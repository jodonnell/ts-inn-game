// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VERSION } from "@/src/shared/net/hello"
import { createToken } from "@/src/shared/net/rooms"
import { hostRoom, joinRoom, type RoomView, type SavedGame } from "./ofInn"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import { pageOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { createFakeNetwork } from "../shared/net/fakeNetwork"

/*
 * Rooms over the real transport for two computers, on a network in memory.
 */

let net: ReturnType<typeof createFakeNetwork>
let stops: (() => void)[]
const log = ["log", "warn", "error"] as const
beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  stops = []
  log.forEach((level) => vi.spyOn(console, level))
})
afterEach(() => {
  stops.forEach((stop) => stop())
  // A code or a token lets anyone in.
  for (const level of log) expect(console[level]).not.toHaveBeenCalled()
  vi.useRealTimers()
})

const pass = async (ms: number) => void (await vi.advanceTimersByTimeAsync(ms))

/** What is shown in a window, whose player does this in each step. */
const openWindow = () => {
  const views: RoomView[] = []
  let input: PlayerInput = NO_INPUT
  const options = {
    controls: { update() {}, release() {}, takeInput: () => input },
    openTransport: net.openTransport,
    onChange(view: RoomView) {
      const before = views.at(-1)
      const [old, next] = [before, view].map((each) =>
        each?.kind === "playing" ? each.game : null,
      )
      if (old !== next) {
        old?.stop()
        next?.start()
      }
      views.push(view)
    },
  }
  stops.push(() => {
    const last = views.at(-1)
    if (last?.kind === "playing") last.game.stop()
  })
  return {
    options,
    views,
    view: () => views.at(-1),
    state() {
      const view = views.at(-1)
      if (view?.kind !== "playing") throw new Error(`It is ${view?.kind}`)
      return view.game.getFrame().current
    },
    do: (next: Partial<PlayerInput>) => (input = { ...NO_INPUT, ...next }),
  }
}

const openHost = (
  name = "Ana",
  codes = ["ABC234"],
  from?: SavedGame,
  skips?: true,
) => {
  const { options, ...window } = openWindow()
  const left = [...codes]
  const room = hostRoom({
    ...options,
    ...{ name, seed: () => 7, from, skips },
    makeCode: () => left.shift()!,
  })
  stops.push(room.leave)
  return { ...window, ...room }
}

const openFriend = (name = "Bo", token = createToken(), code = "ABC234") => {
  const { options, ...window } = openWindow()
  const room = joinRoom({ ...options, name, token, code })
  stops.push(room.leave)
  return { ...window, ...room }
}

const lobby = {
  ...{ kind: "lobby", code: "ABC234", isFindable: true, name: "Ana" },
  ...{ friend: null, isReady: false, note: null, begins: 0 },
  gameId: expect.stringMatching(/^\w{24}$/),
}

describe("a new game on the second day", () => {
  it("is known to both in the lobby, and begins with the report for both", async () => {
    const host = openHost("Ana", undefined, undefined, true)
    const friend = openFriend()
    await pass(200)
    for (const { view } of [host, friend])
      expect(view()).toMatchObject({ kind: "lobby", begins: 1 })
    host.setReady(true)
    friend.setReady(true)
    await pass(200)
    for (const { state } of [host, friend])
      expect(state().players.map(pageOf)).toEqual(["report", "report"])
    expect(host.state().players.map(({ away }) => away)).toEqual([
      ...[undefined, undefined],
    ])
  })

  it("isn't what the others are said to be", async () => {
    const host = openHost()
    const friend = openFriend()
    await pass(200)
    for (const { view } of [host, friend])
      expect(view()).toMatchObject({ kind: "lobby", begins: 0 })
    host.leave()
    const state = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
    const old = openHost("Ana", ["XYZ789"], { state })
    const other = openFriend("Bo", undefined, "XYZ789")
    await pass(200)
    for (const { view } of [old, other]) {
      expect(view()).toMatchObject({ kind: "lobby" })
      expect(view()).not.toHaveProperty("begins")
    }
  })
})

describe("a host", () => {
  it("opens a room, and waits in it", async () => {
    const host = openHost()
    expect(host.views).toEqual([{ kind: "connecting", isBack: false }])
    await pass(100)
    expect(host.views.slice(1)).toEqual([lobby])
  })

  it("takes another code when one is taken, but not for ever", async () => {
    openHost()
    await pass(100)
    const second = openHost("Bo", ["ABC234", "ABC234", "XYZ789"])
    await pass(100)
    expect(second.view()).toEqual({ ...lobby, name: "Bo", code: "XYZ789" })
    expect(second.views).toHaveLength(2)
    const third = openHost("Bo", Array(100).fill("ABC234"))
    await pass(1000)
    expect(third.view()).toEqual({ kind: "failed", problem: "codeTaken" })
    expect(net.peers.length).toBeLessThan(12)
  })

  it("says why no room can be opened", async () => {
    net.network.broker = "down"
    const host = openHost()
    await pass(100)
    expect(host.view()).toEqual({ kind: "failed", problem: "noNetwork" })
  })

  it("says while nobody new can find the room", async () => {
    const host = openHost()
    await pass(100)
    net.setBroker("down")
    await pass(100)
    expect(host.view()).toEqual({ ...lobby, isFindable: false })
    net.setBroker("up")
    await pass(2000)
    expect(host.view()).toEqual(lobby)
  })
})

/** A host and a friend in the lobby of their room. */
const openBoth = async (token?: string) => {
  const host = openHost()
  await pass(100)
  const friend = openFriend("Bo", token)
  await pass(100)
  return { host, friend }
}
const bo = { name: "Bo", isReady: false }
const ana = { name: "Ana", isReady: false }

describe("a friend", () => {
  it("comes into the room, and both see who the other is", async () => {
    const { host, friend } = await openBoth()
    expect(friend.views).toEqual([
      { kind: "connecting", isBack: false },
      // The friend is told how far the game is, as it may be a saved one.
      ...[
        { ...lobby, name: "Bo", friend: ana, at: { step: 0, playFrom: null } },
      ],
    ])
    expect(host.views.at(-1)).toEqual({ ...lobby, friend: bo })
  })

  it("sees their own name as the others do", async () => {
    const long = openHost("Maximiliana Alejandrina")
    await pass(100)
    expect(long.view()).toMatchObject({ name: "Maximiliana Alejandr" })
  })

  it("is seen to be ready, and sees it of the host", async () => {
    const { host, friend } = await openBoth()
    friend.setReady(true)
    await pass(100)
    expect(host.view()).toMatchObject({ friend: { ...bo, isReady: true } })
    expect(friend.view()).toMatchObject({ isReady: true, friend: ana })
    friend.setReady(false)
    await pass(100)
    expect(host.view()).toMatchObject({ friend: bo })
    expect(friend.view()).toMatchObject({ isReady: false })
    host.setReady(true)
    await pass(100)
    expect(friend.view()).toMatchObject({ friend: { ...ana, isReady: true } })
    expect(host.view()).toMatchObject({ isReady: true })
  })

  it.each([
    ["nobodyThere", () => {}],
    ["noNetwork", () => net.setBroker("down")],
  ])("hears why they can't come in: %s", async (problem, prepare) => {
    prepare()
    const friend = openFriend()
    await pass(100)
    expect(friend.views.slice(1)).toEqual([{ kind: "failed", problem }])
  })
})

type Both = Awaited<ReturnType<typeof openBoth>>

const startBoth = async ({ host, friend }: Both) => {
  host.setReady(true)
  friend.setReady(true)
  await pass(100)
  return { host, friend }
}

describe("the game", () => {
  it("starts for both once both are ready, whoever is first", async () => {
    for (const first of ["host", "friend"] as const) {
      const { host, friend } = await openBoth()
      const [one, two] = first === "host" ? [host, friend] : [friend, host]
      one.setReady(true)
      await pass(1000)
      expect([host, friend].map((each) => each.view()?.kind)).toEqual([
        ...["lobby", "lobby"],
      ])
      two.setReady(true)
      await pass(1)
      // The scene opens with a bell, which only the first state brings.
      for (const each of [host, friend])
        expect(each.state()).toMatchObject({ step: 0, playFrom: null })
      expect(host.view()).toMatchObject({ isLost: false, friend: "Bo" })
      expect(friend.view()).toMatchObject({ isLost: false, friend: "Ana" })
      host.leave()
      friend.leave()
      await pass(1000)
    }
  })

  it("is skipped ahead by both, and has each walk their own player", async () => {
    const { host, friend } = await startBoth(await openBoth())
    const start = host.state()
    for (const each of [host, friend]) each.do({ interactPressed: true })
    await pass(200)
    friend.do({ moveX: 1 })
    host.do({})
    await pass(1000)
    for (const each of [host, friend]) {
      const { playFrom, players } = each.state()
      expect(playFrom).toBeLessThan(20)
      expect(players[0].place).toEqual(start.players[0].place)
      expect(players[1].place.x).toBeGreaterThan(start.players[1].place.x)
    }
  })

  it("takes no notice of a friend who is ready a moment late", async () => {
    const { friend } = await startBoth(await openBoth())
    friend.setReady(false)
    await pass(1000)
    expect(friend.state().step).toBeGreaterThan(10)
  })

  it("is shown as lost while nothing comes from the host", async () => {
    const { host, friend } = await startBoth(await openBoth())
    await pass(100)
    const view = host.view()
    if (view?.kind === "playing") view.game.stop()
    await pass(1200)
    expect(friend.view()).toMatchObject({ kind: "playing", isLost: true })
  })
})

const failed = (problem: string) => ({ kind: "failed", problem })
const gone = { kind: "gone", name: "Bo" }

describe("which game it is", () => {
  const idOf = (view?: RoomView) => view && "gameId" in view && view.gameId

  it("is the same for both, from the lobby on, and no two are", async () => {
    const { host, friend } = await openBoth()
    const id = idOf(host.view())
    expect(idOf(friend.view())).toBe(id)
    await startBoth({ host, friend })
    expect([host, friend].map(({ view }) => idOf(view()))).toEqual([id, id])
    host.leave()
    friend.leave()
    const next = await openBoth()
    expect(idOf(next.host.view())).not.toBe(id)
  })

  it("is the saved one if it goes on, where it was, once both are ready", async () => {
    const begun = createGame(innWorld, { seed: 5, players: ["p1", "p2"] })
    const state = {
      ...{ ...begun, step: 900, playFrom: 890 },
      players: [begun.players[0], { ...begun.players[1], away: true as const }],
      keys: { ...begun.keys, "room-3": { kind: "player", id: "p2" } as const },
    }
    const from = { state, game: createToken() }
    const host = openHost("Ana", ["ABC234"], from)
    await pass(100)
    const friend = openFriend()
    // However long they take to come and be ready
    await pass(70_000)
    expect(idOf(friend.view())).toBe(from.game)
    const { begins: _, ...saved } = lobby
    void _
    expect(host.view()).toEqual({ ...saved, friend: bo })
    await startBoth({ host, friend })
    await pass(1000)
    for (const each of [host, friend]) {
      const now = each.state()
      expect(now.step).toBeGreaterThan(900)
      expect(now.step).toBeLessThan(930)
      const { step } = now
      const guests = begun.guests.map((guest) => ({
        ...{ ...guest, unanswered: expect.any(Number) as number },
      }))
      expect(now).toEqual({
        ...{ ...begun, step, playFrom: 890, keys: state.keys, guests },
      })
      expect(idOf(each.view())).toBe(from.game)
    }
  })
})

it("tells who joins how far the game is, at the desk and while it runs", async () => {
  const begun = createGame(innWorld, { seed: 5, players: ["p1", "p2"] })
  const state = { ...begun, step: 900, playFrom: 390 }
  const token = createToken()
  /** What a window hears first of the room as it comes in. */
  const hear = async (token: string) => {
    const heard: unknown[] = []
    net.openTransport().connect(
      (link) => {
        link.onMessage((message) => void heard.push(message))
        link.send({ kind: "hello", version: VERSION })
        link.send({ kind: "join", token, name: "Bo" })
      },
      () => {},
    )
    await pass(100)
    return heard.find((each) => (each as { kind: string }).kind === "room")
  }
  const host = openHost("Ana", ["ABC234"], { state })
  await pass(100)
  expect(await hear(token)).toMatchObject({ at: { step: 900, playFrom: 390 } })
  const friend = openFriend("Bo", token)
  await pass(100)
  await startBoth({ host, friend })
  await pass(1000)
  const { step } = host.state()
  expect(step).toBeGreaterThan(905)
  const { at } = (await hear(token)) as { at: typeof state }
  expect(at.step).toBeGreaterThanOrEqual(step)
  expect(at).toEqual({ step: at.step, playFrom: 390 })
})

it("gives each window the host's own states, to save the game by", async () => {
  const { host, friend } = await startBoth(await openBoth())
  for (const each of [host, friend]) each.do({ interactPressed: true })
  await pass(200)
  host.do({})
  friend.do({ moveX: 1 })
  net.network.delayMs = 100
  const [hosts, friends] = [host, friend].map((each) => {
    const view = each.view()
    if (view?.kind !== "playing") throw new Error("There is no game")
    const states: GameState[] = []
    view.watchHost((state) => states.push(state))
    return states
  })
  await pass(500)
  expect(friends.length).toBeGreaterThan(5)
  const steps = friends.map(({ step }) => step)
  expect(friends.slice(1)).toEqual(
    hosts.filter(({ step }) => steps.slice(1).includes(step)),
  )
  // What is shown to the friend is ahead of that.
  const shown = friend.state().players[1].place.x
  expect(shown).toBeGreaterThan(friends.at(-1)!.players[1].place.x)
})

describe("the only place", () => {
  it.each(["in the lobby", "in the game"])(
    "isn't given to a third, %s, who doesn't keep knocking",
    async (where) => {
      const { host, friend } = await openBoth()
      if (where === "in the game") await startBoth({ host, friend })
      const before = host.views.length
      const third = openFriend("Cy")
      await pass(100)
      expect(third.views.slice(1)).toEqual([failed("full")])
      const tries = net.peers.length
      await pass(120_000)
      expect(net.peers).toHaveLength(tries)
      expect(host.views).toHaveLength(before)
      const { kind } = host.view()!
      expect(friend.view()!.kind).toBe(kind)
    },
  )

  it("goes to nobody who only links, or asks in the wrong way", async () => {
    const host = openHost()
    await pass(100)
    net.openTransport().connect((link) => {
      link.send({ kind: "hello", version: VERSION })
      link.send({ kind: "join", name: "Cy" })
      link.send({ kind: "ready", isReady: true })
    })
    await pass(100)
    expect(host.views.slice(1)).toEqual([lobby])
    openFriend()
    await pass(100)
    expect(host.view()).toMatchObject({ friend: bo })
  })

  it("is given back to the friend's own window, at once", async () => {
    const token = createToken()
    const { host, friend } = await openBoth(token)
    // It crashed, and the host has heard nothing of that yet.
    const back = openFriend("Bo", token)
    await pass(100)
    expect(back.view()).toMatchObject({ kind: "lobby", friend: ana })
    expect(friend.view()).toEqual(failed("replaced"))
    expect(host.view()).toEqual({ ...lobby, friend: bo })
    await startBoth({ host, friend: back })
    expect(back.state().step).toBeLessThan(3)
  })

  it("is kept for a minute for who reloads, and nobody is ready then", async () => {
    const token = createToken()
    const { host, friend } = await openBoth(token)
    host.setReady(true)
    await pass(100)
    net.closeLinks()
    friend.leave()
    await pass(100)
    expect(host.view()).toEqual({ ...lobby, note: gone })
    const third = openFriend("Cy")
    await pass(50_000)
    expect(third.view()).toEqual(failed("full"))
    const back = openFriend("Bo", token)
    await pass(100)
    expect(host.view()).toEqual({ ...lobby, friend: bo })
    expect(back.view()).toMatchObject({ friend: ana, isReady: false })
  })

  it("is free for anybody after that, and no sooner", async () => {
    const { host, friend } = await openBoth()
    net.closeLinks()
    friend.leave()
    await pass(59_500)
    const early = openFriend("Cy")
    await pass(100)
    expect(early.view()).toEqual(failed("full"))
    await pass(500)
    openFriend("Cy")
    await pass(100)
    expect(host.view()).toMatchObject({ friend: { name: "Cy" }, note: null })
  })

  it("is free at once when the friend leaves", async () => {
    const { host, friend } = await openBoth()
    friend.leave()
    await pass(100)
    expect(host.view()).toEqual({ ...lobby, note: gone })
    expect(friend.views).toHaveLength(2)
    openFriend("Cy")
    await pass(100)
    expect(host.view()).toMatchObject({ friend: { name: "Cy" } })
  })

  it("stays the friend's in the game, where they left off", async () => {
    const token = createToken()
    const { host, friend } = await startBoth(await openBoth(token))
    await pass(500)
    const [{ game }] = host.views.filter((view) => view.kind === "playing")
    net.closeLinks()
    friend.leave()
    await pass(1000)
    expect(host.state().step).toBeGreaterThan(20)
    const back = openFriend("Bo", token)
    await pass(200)
    expect(back.state().step).toBeGreaterThan(20)
    // No lobby flashes by.
    expect(back.views.map(({ kind }) => kind)).toEqual([
      ...["connecting", "playing"],
    ])
    expect(back.view()).toMatchObject({ friend: "Ana" })
    expect(host.view()).toMatchObject({ kind: "playing", game })
  })
})

describe("a link that is lost", () => {
  it("comes back by itself, to the lobby or the game", async () => {
    const { host, friend } = await openBoth()
    net.closeLinks()
    await pass(100)
    expect(friend.view()).toEqual({ kind: "connecting", isBack: true })
    await pass(1000)
    expect(friend.view()).toMatchObject({ kind: "lobby", friend: ana })
    await startBoth({ host, friend })
    net.closeLinks()
    await pass(100)
    expect(friend.view()).toEqual({ kind: "connecting", isBack: true })
    await pass(1000)
    expect(friend.view()).toMatchObject({ kind: "playing", friend: "Ana" })
  })

  it.each([
    ["a Wi-Fi that went without a word", () => net.cutLinks(), 12_000],
    [
      "half a minute without any network",
      () => {
        net.setBroker("down")
        net.cutLinks()
        setTimeout(() => net.setBroker("up"), 30_000)
      },
      50_000,
    ],
  ])("has both play on as before after %s", async (_, lose, ms) => {
    const { host, friend } = await startBoth(await openBoth())
    const games = (views: RoomView[]) =>
      new Set(
        views.flatMap((view) => (view.kind === "playing" ? view.game : [])),
      )
    for (const each of [host, friend]) each.do({ interactPressed: true })
    await pass(200)
    host.do({})
    friend.do({ moveX: 1 })
    await pass(500)
    lose()
    await pass(ms)
    for (const each of [host, friend]) {
      expect(each.view()).toMatchObject({ kind: "playing", news: null })
      expect(each.state().players.map(({ id }) => id)).toEqual(["p1", "p2"])
    }
    expect(games(host.views).size).toBe(1)
    expect(games(friend.views).size).toBe(2)
    // Their new window's keys count from the first, and are predicted.
    const from = host.state().players[1].place.x
    friend.do({ moveX: -1 })
    await pass(60)
    expect(friend.state().players[1].place.x).toBeLessThan(from)
    await pass(500)
    const { players } = host.state()
    expect(players[1].place.x).toBeLessThan(from - 3000)
    expect(players[1].away).toBeUndefined()
    expect(friend.state().step).toBeGreaterThan(host.state().step - 5)
  })

  it("is given up after a while when the host is gone for good", async () => {
    const { host, friend } = await startBoth(await openBoth())
    const view = host.view()
    if (view?.kind === "playing") view.game.stop()
    net.setBroker("down")
    net.closeLinks()
    await pass(300_000)
    expect(friend.view()).toEqual(failed("gameLost"))
  })

  it("is given up in the lobby too, where no game is over", async () => {
    const { friend } = await openBoth()
    net.setBroker("down")
    net.closeLinks()
    await pass(300_000)
    expect(friend.view()).toEqual(failed("lost"))
  })

  it("is tried for two minutes at most, however long each try takes", async () => {
    const { friend } = await startBoth(await openBoth())
    net.network.broker = "silent"
    net.closeLinks()
    await pass(119_000)
    expect(friend.view()).toEqual({ kind: "connecting", isBack: true })
    await pass(1500)
    expect(friend.view()).toEqual(failed("gameLost"))
    expect(net.peers.at(-1)!.destroyed).toBe(true)
  })

  it("doesn't end the game later on, once it is back", async () => {
    const { friend } = await startBoth(await openBoth())
    net.closeLinks()
    await pass(130_000)
    expect(friend.view()).toMatchObject({ kind: "playing", isLost: false })
  })

  it("has two minutes again after it was back", async () => {
    const { friend } = await startBoth(await openBoth())
    net.closeLinks()
    await pass(2000)
    await pass(117_500)
    net.network.broker = "silent"
    net.closeLinks()
    await pass(60_000)
    expect(friend.view()).toEqual({ kind: "connecting", isBack: true })
  })
})

describe("the host in the game", () => {
  const invite = { code: "ABC234", isFindable: true }

  it("is told that the friend is gone, plays on, and that they are back", async () => {
    const token = createToken()
    const { host, friend } = await startBoth(await openBoth(token))
    expect(host.view()).toMatchObject({ news: null })
    net.closeLinks()
    friend.leave()
    await pass(100)
    expect(host.view()).toMatchObject({
      ...{ kind: "playing", isLost: false, friend: "Bo" },
      news: { kind: "gone", ...invite },
    })
    const { step } = host.state()
    await pass(1000)
    expect(host.state().step).toBe(step + 20)

    openFriend("Bo", token)
    await pass(100)
    expect(host.view()).toMatchObject({ friend: "Bo", news: { kind: "back" } })
    await pass(5000)
    expect(host.view()).toMatchObject({ friend: "Bo", news: null })
  })

  it("hears when the place is given up, and who comes instead", async () => {
    const { host, friend } = await startBoth(await openBoth())
    net.closeLinks()
    friend.leave()
    await pass(59_000)
    expect(host.view()).toMatchObject({ news: { kind: "gone" } })
    await pass(1500)
    expect(host.view()).toMatchObject({
      ...{ friend: "Bo", news: { kind: "givenUp", ...invite } },
    })
    openFriend("Cy")
    await pass(100)
    expect(host.view()).toMatchObject({ friend: "Cy", news: { kind: "came" } })
  })

  it("hears when the friend leaves, and can invite anybody at once", async () => {
    const { host, friend } = await startBoth(await openBoth())
    friend.leave()
    await pass(100)
    expect(host.view()).toMatchObject({
      ...{ friend: "Bo", news: { kind: "left", ...invite } },
    })
    // No word of a minute that nobody waits for
    await pass(61_000)
    expect(host.view()).toMatchObject({ news: { kind: "left" } })
    net.setBroker("down")
    await pass(100)
    expect(host.view()).toMatchObject({ news: { isFindable: false } })
  })

  it("isn't told of a friend who was back before they were missed", async () => {
    const token = createToken()
    const { host } = await startBoth(await openBoth(token))
    const before = host.views.length
    const back = openFriend("Bo", token)
    await pass(6000)
    expect(back.view()).toMatchObject({ kind: "playing" })
    const since = host.views.slice(before)
    expect(since.length).toBeGreaterThan(0)
    for (const view of since) expect(view).toMatchObject({ news: null })
  })

  it("isn't told in the game of who was gone in the lobby", async () => {
    const token = createToken()
    const { host, friend } = await openBoth(token)
    net.closeLinks()
    friend.leave()
    await pass(1000)
    const back = openFriend("Bo", token)
    await pass(100)
    await startBoth({ host, friend: back })
    expect(host.view()).toMatchObject({ kind: "playing", news: null })
    await pass(61_000)
    expect(host.view()).toMatchObject({ kind: "playing", news: null })
  })

  it("isn't told of the one before when the friend is gone twice", async () => {
    const token = createToken()
    const { host, friend } = await startBoth(await openBoth(token))
    net.closeLinks()
    friend.leave()
    await pass(59_500)
    const back = openFriend("Bo", token)
    await pass(200)
    net.closeLinks()
    back.leave()
    await pass(5000)
    expect(host.view()).toMatchObject({ news: { kind: "gone" } })
  })
})

describe("leaving", () => {
  it("is told to the friend at once, who doesn't look for the host", async () => {
    for (const where of ["lobby", "game"]) {
      const { host, friend } = await openBoth()
      if (where === "game") await startBoth({ host, friend })
      const shown = host.views.length
      host.leave()
      await pass(100)
      const problem = where === "game" ? "gameOver" : "left"
      expect(friend.view()).toEqual(failed(problem))
      const tries = net.peers.length
      await pass(60_000)
      expect(net.peers).toHaveLength(tries)
      expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
      const { length } = host.views
      expect(length).toBe(shown)
      friend.leave()
    }
  })

  it("is what a host does who closes or reloads the page", async () => {
    // Both are in one page here, and only the host's goes.
    const add = vi.spyOn(window, "addEventListener")
    const host = openHost()
    const goes = add.mock.calls.filter(([type]) => type === "pagehide")
    add.mockRestore()
    await pass(100)
    const friend = openFriend()
    await pass(100)
    await startBoth({ host, friend })
    for (const [, listener] of goes)
      (listener as (event: Event) => void)(new Event("pagehide"))
    await pass(100)
    expect(friend.view()).toEqual(failed("gameOver"))
  })

  it("leaves nothing that runs or listens, also while the link is lost", async () => {
    const listeners = new Set<unknown>()
    const { addEventListener: add, removeEventListener: remove } = window
    vi.spyOn(window, "addEventListener").mockImplementation(
      (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "pagehide") listeners.add(listener)
        add.call(window, type, listener)
      },
    )
    vi.spyOn(window, "removeEventListener").mockImplementation(
      (type: string, listener: EventListenerOrEventListenerObject) => {
        if (type === "pagehide") listeners.delete(listener)
        remove.call(window, type, listener)
      },
    )
    const { host, friend } = await startBoth(await openBoth())
    const view = host.view()
    expect(listeners.size).toBeGreaterThan(0)
    net.network.broker = "silent"
    net.closeLinks()
    await pass(1000)
    expect(host.view()).toMatchObject({ news: { kind: "gone" } })
    expect(friend.view()).toEqual({ kind: "connecting", isBack: true })
    host.leave()
    friend.leave()
    if (view?.kind === "playing") view.game.stop()
    // What was on its way
    await pass(1000)
    expect(vi.getTimerCount()).toBe(0)
    expect(listeners.size).toBe(0)
    vi.mocked(window.addEventListener).mockRestore()
    vi.mocked(window.removeEventListener).mockRestore()
  })

  it("works at any time, and nothing is shown after it", async () => {
    net.network.delayMs = 100
    for (const open of [openHost, openFriend]) {
      const { leave, views } = open()
      await pass(50)
      leave()
      await pass(1000)
      expect(views).toHaveLength(1)
    }
    expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
  })
})

describe("another version of the game", () => {
  it("is told to the host, until somebody comes in", async () => {
    const host = openHost()
    await pass(100)
    const transport = net.openTransport()
    transport.connect((link) => link.send({ kind: "hello", version: 1 }))
    await pass(100)
    const note = { kind: "otherVersion" }
    expect(host.view()).toEqual({ ...lobby, note })
    transport.close()
    await pass(1000)
    expect(host.view()).toEqual({ ...lobby, note })
    openFriend()
    await pass(100)
    expect(host.view()).toEqual({ ...lobby, friend: bo })
  })

  it("has the friend give up", async () => {
    net.openTransport().listen((link) => {
      link.send({ kind: "hello", version: 1 })
    })
    await pass(100)
    const friend = openFriend()
    await pass(100)
    expect(friend.views.slice(1)).toEqual([failed("otherVersion")])
    const tries = net.peers.length
    await pass(60_000)
    expect(net.peers).toHaveLength(tries)
    expect(net.peers.at(-1)!.destroyed).toBe(true)
  })

  it("is nothing to a host who has a friend", async () => {
    const { host } = await openBoth()
    const { length } = host.views
    net.openTransport().connect((link) => {
      link.send({ kind: "hello", version: 1 })
    })
    await pass(100)
    expect(host.views).toHaveLength(length)
  })
})
