// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { VERSION } from "@/src/net/hello"
import { createToken } from "@/src/net/rooms"
import { hostRoom, joinRoom, type RoomView } from "@/src/session/room"
import { NO_INPUT, type PlayerInput } from "@/src/sim/input"
import { createFakeNetwork } from "../net/fakeNetwork"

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

const openHost = (name = "Ana", codes = ["ABC234"]) => {
  const { options, ...window } = openWindow()
  const left = [...codes]
  const room = hostRoom({
    ...options,
    ...{ name, seed: () => 7 },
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
  ...{ friend: null, isReady: false, note: null },
}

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
      { ...lobby, name: "Bo", friend: ana },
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

  it("is given up after a while when the host is gone for good", async () => {
    const { host, friend } = await startBoth(await openBoth())
    const view = host.view()
    if (view?.kind === "playing") view.game.stop()
    net.setBroker("down")
    net.closeLinks()
    await pass(300_000)
    expect(friend.view()).toEqual(failed("lost"))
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
      expect(friend.view()).toEqual(failed("left"))
      const tries = net.peers.length
      await pass(60_000)
      expect(net.peers).toHaveLength(tries)
      expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
      const { length } = host.views
      expect(length).toBe(shown)
      friend.leave()
    }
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
