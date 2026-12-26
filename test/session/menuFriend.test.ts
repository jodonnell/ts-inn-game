// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest"
import { createToken } from "@/src/net/rooms"
import { joinRoom, type RoomView } from "@/src/session/room"
import { readSave, writeSave } from "@/src/save/format"
import * as swap from "@/src/save/swap"
import { NO_INPUT } from "@/src/sim/input"
import { pageOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { afternoonInTown } from "@/src/sim/town/begin"
import { nightInYard } from "@/src/sim/yard/night"
import { PLAYERS } from "@/src/session/together"
import {
  net,
  stops,
  pass,
  controls,
  shared,
  openMenu,
  openRoom,
  roomIn,
} from "./openedMenu"

vi.mock("@/src/save/swap", { spy: true })

const { swapPlayers } = swap

describe("a game with a friend", () => {
  afterEach(() => void vi.restoreAllMocks())

  const KEY = "inn-game/save/together"
  const read = () => readSave(localStorage.getItem(KEY))
  const kept = () => {
    const save = read()
    if (!save.ok) throw new Error(save.problem)
    return save
  }
  const playing = (menu: ReturnType<typeof openMenu>) => {
    const view = menu.view()
    if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
    return view
  }
  /** Starts what the menu shows, as the page does. */
  const run = (menu: ReturnType<typeof openMenu>) => {
    const { game } = playing(menu)
    stops.push(game.stop)
    game.start()
  }
  /** A friend on another computer, who comes into this window's room. */
  const friendComes = async (menu: ReturnType<typeof openMenu>) => {
    await pass()
    const room = roomIn(menu.view())
    if (room?.kind !== "lobby") throw new Error("There is no lobby")
    const views: RoomView[] = []
    const friend = joinRoom({
      ...{ ...shared, code: room.code, name: "Bo", token: createToken() },
      onChange: (view) => views.push(view),
    })
    stops.push(friend.leave)
    await pass()
    menu.setReady(true)
    friend.setReady(true)
    await pass()
    run(menu)
    await pass()
    const { gameId } = views.at(-1) as Extract<RoomView, { kind: "playing" }>
    return { ...friend, gameId }
  }

  it("is saved by its host, as one alone is", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    const { gameId } = await friendComes(menu)
    const { game, isSaved } = playing(menu)
    expect(isSaved).toBe(true)
    expect(kept().game).toBe(gameId)
    await pass(1000)
    const { current } = game.getFrame()
    menu.goToMain()
    expect(kept().state).toEqual(current)
    expect(localStorage.getItem("inn-game/save/alone")).toBeNull()
  })

  it.each([
    ["a fight", nightInYard],
    ["a town", afternoonInTown],
  ])(
    "is %s for both if that is tried out, and leaves what each has saved",
    async (_, beginning) => {
      const state = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
      const OTHER = writeSave(state, { game: createToken() })
      localStorage.setItem(KEY, OTHER)
      const begin = (players: readonly string[]) =>
        beginning(innWorld, { seed: 1, players })
      const host = openMenu("/?new", begin, true)
      host.withFriend()
      host.host()
      // Nothing is lost, so nobody is asked.
      await pass()
      const room = roomIn(host.view())
      if (room?.kind !== "lobby") throw new Error("There is no lobby")
      const guest = openMenu(`/?new#room=${room.code}`)
      guest.join(room.code)
      await pass()
      expect(roomIn(guest.view())?.kind).toBe("lobby")
      guest.setReady(true)
      host.setReady(true)
      await pass()
      run(host)
      run(guest)
      await pass(12_000)
      for (const menu of [host, guest]) {
        expect(playing(menu).isSaved).toBe(false)
        const { players } = playing(menu).game.getFrame().current
        expect(players.map(({ id }) => id)).toEqual(["p1", "p2"])
        menu.goToMain()
      }
      expect(localStorage.getItem(KEY)).toBe(OTHER)
    },
  )

  it("isn't offered where only a fight is tried out, nor is a game alone", () => {
    const state = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
    localStorage.setItem(KEY, writeSave(state, { game: createToken() }))
    const begin = (players: readonly string[]) =>
      nightInYard(innWorld, { seed: 1, players })
    localStorage.setItem(
      "inn-game/save/alone",
      writeSave(createGame(innWorld, { seed: 1, players: ["p1"] })),
    )
    const menu = openMenu("/?new", begin, true)
    // Whoever has saved a game would go on with that by a single press.
    expect(menu.view()).toEqual({ kind: "main" })
    menu.withFriend()
    expect(menu.view()).toEqual({ kind: "friend" })
  })

  it("can begin on the second day, and is saved as any other", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.skipToSaturday()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ begins: 1 })
    await friendComes(menu)
    expect(playing(menu).isSaved).toBe(true)
    expect(kept().state.players.map(pageOf)).toEqual(["report", "report"])
    menu.goToMain()

    // Another takes its place once its host has said so.
    menu.withFriend()
    menu.skipToSaturday()
    expect(menu.view()).toMatchObject({ kind: "anew", isTogether: true })
    menu.skipToSaturday()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ begins: 1 })
    menu.goBack()
    menu.host()
    menu.startAnew()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ begins: 0 })
  })

  it("still begins on the second day after a try that failed", async () => {
    const menu = openMenu()
    menu.withFriend()
    net.setBroker("down")
    menu.skipToSaturday()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ kind: "failed" })
    net.setBroker("up")
    menu.tryAgain()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ begins: 1 })
  })

  /** Joins a friend's room, which is on another computer. */
  const joinThem = async (host: Awaited<ReturnType<typeof openRoom>>) => {
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    menu.setReady(true)
    host.setReady(true)
    await pass()
    return menu
  }
  const gameOf = (view: RoomView) => {
    if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
    stops.push(view.game.stop)
    return view
  }

  it("is kept by the friend too, who is its first player there", async () => {
    const host = await openRoom()
    const menu = await joinThem(host)
    const { game, gameId } = gameOf(host.view())
    run(menu)
    game.start()
    expect(playing(menu).isSaved).toBe(false)
    await pass(6000)
    expect(playing(menu).isSaved).toBe(true)
    expect(kept().game).toBe(gameId)
    // All that has come from the host by now, as the host has it
    await pass(1000)
    game.stop()
    await pass()
    const { current } = game.getFrame()
    menu.goToMain()
    expect(kept().state).toEqual(swapPlayers(current))
    expect(localStorage).toHaveLength(1)
  })

  it("is kept as the host has it, not as the friend foresees it", async () => {
    const players = Object.values(PLAYERS)
    const begun = createGame(innWorld, { seed: 1, players })
    const host = await openRoom("ABC234", { state: { ...begun, playFrom: 0 } })
    const menu = await joinThem(host)
    net.network.delayMs = 150
    const { game } = gameOf(host.view())
    const states = new Map<number, GameState>()
    game.watch((state) => void states.set(state.step, state))
    run(menu)
    game.start()
    const right = { ...NO_INPUT, moveX: 1 } as const
    vi.spyOn(controls, "takeInput").mockReturnValue(right)
    await pass(1000)
    menu.goToMain()
    const { state } = kept()
    const theirs = states.get(state.step)!
    expect(theirs.players[1]).not.toEqual(begun.players[1])
    expect(state).toEqual(swapPlayers(theirs))
  })

  it.each([
    ["leaves", "gameOver", (leave: () => void) => leave()],
    ["is gone", "gameLost", () => (net.setBroker("down"), net.closeLinks())],
  ] as const)(
    "is kept as it was once the host %s, and the friend is told",
    async (_, problem, end) => {
      const host = await openRoom()
      const menu = await joinThem(host)
      const { game } = gameOf(host.view())
      run(menu)
      game.start()
      await pass(2000)
      game.stop()
      await pass()
      const { current } = game.getFrame()
      end(host.leave)
      await pass()
      expect(kept().state).toEqual(swapPlayers(current))
      await pass(130_000)
      expect(menu.view()).toEqual({
        ...{ kind: "room", role: "guest", isSaved: true },
        room: { kind: "failed", problem },
      })
    },
  )

  it("isn't said to be kept where the friend's browser can't", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    const host = await openRoom()
    const menu = await joinThem(host)
    run(menu)
    gameOf(host.view()).game.start()
    await pass(2000)
    host.leave()
    await pass()
    expect(menu.view()).toMatchObject({ kind: "room", isSaved: false })
  })

  /** A host and a friend, each in a window of this browser. */
  const playBeside = async (isAnew = false) => {
    const host = openMenu()
    host.withFriend()
    host.host()
    if (isAnew) host.startAnew()
    await pass()
    const room = roomIn(host.view())
    const code = room?.kind === "lobby" ? room.code : ""
    const menu = openMenu(`/?new#room=${code}`)
    menu.join(code)
    await pass()
    expect(menu.view()).toMatchObject({ kind: "room" })
    for (const each of [menu, host]) each.setReady(true)
    await pass()
    for (const each of [menu, host]) run(each)
    return { host, menu }
  }

  it("has nobody asked in its host's own browser about the one before", async () => {
    const before = createGame(innWorld, { seed: 2, players: ["p1", "p2"] })
    localStorage.setItem(KEY, writeSave(before, { game: createToken() }))
    const { menu } = await playBeside(true)
    expect(menu.views.map(({ kind }) => kind)).not.toContain("replace")
  })

  it("isn't said to be saved in one browser that keeps no game", async () => {
    const { setItem } = Storage.prototype
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
      this: Storage,
      key: string,
      text: string,
    ) {
      if (key === KEY) throw new DOMException("No", "QuotaExceededError")
      setItem.call(this, key, text)
    })
    const { host, menu } = await playBeside()
    await pass(6000)
    for (const each of [host, menu]) expect(playing(each).isSaved).toBe(false)
  })

  it("is saved by its host alone where both play in one browser", async () => {
    const { host, menu } = await playBeside()
    await pass(6000)
    const text = localStorage.getItem(KEY)
    expect(playing(menu).isSaved).toBe(true)
    menu.close()
    expect(localStorage.getItem(KEY)).toBe(text)
    window.dispatchEvent(new Event("storage"))
    await pass(6000)
    expect(host.view()).toMatchObject({ kind: "playing", isSaved: true })
    expect(kept().state.players).toMatchObject([{ id: "p1" }, { away: true }])
  })

  it("is known to be saved at once by a friend who comes back to it", async () => {
    const host = await openRoom()
    const menu = await joinThem(host)
    const { game } = gameOf(host.view())
    run(menu)
    game.start()
    await pass(2000)
    playing(menu).game.stop()
    net.closeLinks()
    await pass(1000)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: true })
    const { step } = kept().state
    run(menu)
    await pass(6000)
    expect(kept().state.step).toBeGreaterThan(step)
  })

  describe("to go on with", () => {
    const game = createToken()
    const begun = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
    const state = {
      // Before anyone gets up
      ...{ ...begun, step: 500, playFrom: 400 },
      keys: { ...begun.keys, "room-3": { kind: "player", id: "p2" } as const },
    }
    const save = { ok: true, state, game }
    const keep = () => localStorage.setItem(KEY, writeSave(state, { game }))

    it("is offered, and is hosted with its place for whoever joins", async () => {
      keep()
      const menu = openMenu()
      expect(menu.view()).toEqual({ kind: "main" })
      menu.withFriend()
      expect(menu.view()).toEqual({ kind: "friend", save })
      menu.continueGame()
      expect(menu.view()).toMatchObject({ kind: "room", role: "host" })
      const friend = await friendComes(menu)
      expect(friend.gameId).toBe(game)
      const { current } = playing(menu).game.getFrame()
      expect(current).toEqual({
        ...{ ...state, step: current.step },
        guests: state.guests.map((guest) => ({
          ...{ ...guest, unanswered: expect.any(Number) as number },
        })),
      })
      expect(current.step).toBeLessThan(510)
      expect(playing(menu).isSaved).toBe(true)
      await pass(1000)
      menu.goToMain()
      expect(kept()).toMatchObject({ game })
      expect(kept().state.step).toBeGreaterThan(515)
    })

    it("is forgotten for a new room once the player goes back", async () => {
      keep()
      const menu = openMenu()
      menu.withFriend()
      menu.continueGame()
      await pass()
      menu.goBack()
      // Nothing is saved any more to ask about.
      localStorage.clear()
      menu.host()
      expect((await friendComes(menu)).gameId).not.toBe(game)
    })

    it("is asked about again if another window has saved since", () => {
      keep()
      const menu = openMenu()
      menu.withFriend()
      menu.host()
      const later = { ...state, step: 900 }
      localStorage.setItem(KEY, writeSave(later, { game }))
      menu.startAnew()
      const save = { ok: true, state: later, game }
      const about = { isTogether: true, hasChanged: true }
      expect(menu.view()).toEqual({ kind: "anew", save, ...about })
    })

    it("ends in the old window as a new one is hosted in another", async () => {
      keep()
      const old = openMenu()
      old.withFriend()
      old.continueGame()
      await friendComes(old)
      const other = openMenu()
      other.withFriend()
      other.host()
      other.startAnew()
      await pass(6000)
      // It is said where that game can be gone on with, and only once.
      const save = { ok: true, game }
      expect(old.view()).toMatchObject({ kind: "friend", save, wentOn: true })
      expect(other.view()).toMatchObject({ kind: "room", role: "host" })
      old.goBack()
      expect(old.view()).not.toHaveProperty("wentOn")
      old.withFriend()
      expect(old.view()).not.toHaveProperty("wentOn")
    })

    it("isn't what a new one is said to be before that is saved", async () => {
      keep()
      const menu = openMenu()
      menu.withFriend()
      menu.continueGame()
      await friendComes(menu)
      menu.goToMain()
      localStorage.clear()
      menu.withFriend()
      menu.host()
      const { length } = menu.views
      await friendComes(menu)
      const first = menu.views
        .slice(length)
        .find(({ kind }) => kind === "playing")
      expect(first).toMatchObject({ isSaved: false })
    })

    it("ends in the old window as it is gone on with in another", async () => {
      keep()
      const old = openMenu()
      old.withFriend()
      old.continueGame()
      await friendComes(old)
      const other = openMenu()
      other.withFriend()
      other.continueGame()
      // The old one would save again before anybody has come to this one.
      await pass(6000)
      expect(old.view()).toMatchObject({ kind: "friend", wentOn: true })
      await friendComes(other)
      await pass(6000)
      expect(playing(other).isSaved).toBe(true)
    })

    it("is still the one to host after a try that failed", async () => {
      keep()
      const menu = openMenu()
      menu.withFriend()
      net.setBroker("down")
      menu.continueGame()
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ kind: "failed" })
      net.setBroker("up")
      menu.tryAgain()
      expect((await friendComes(menu)).gameId).toBe(game)
    })

    it("can't be gone on with if it can't be read, until it is given up", async () => {
      const NEWER = JSON.stringify({ version: 999, state: {} })
      const menu = openMenu()
      menu.withFriend()
      localStorage.setItem(KEY, NEWER)
      const save = { ok: false, problem: "newer" }
      menu.continueGame()
      expect(menu.view()).toEqual({ kind: "friend", save })
      menu.host()
      expect(menu.view()).toEqual({ kind: "anew", save, isTogether: true })
      menu.startAnew()
      expect(localStorage.getItem(KEY)).toBe(NEWER)
      await friendComes(menu)
      expect(playing(menu).isSaved).toBe(true)
      expect(localStorage.getItem(`${KEY}/unreadable`)).toBe(NEWER)
    })

    it("isn't replaced by a new one before its host has said so", async () => {
      keep()
      const menu = openMenu()
      menu.withFriend()
      menu.host()
      const ask = { kind: "anew", save, isTogether: true }
      expect(menu.view()).toEqual(ask)
      menu.goBack()
      expect(menu.view()).toEqual({ kind: "friend", save })
      menu.host()
      menu.startAnew()
      expect(menu.view()).toMatchObject({ kind: "room", role: "host" })
      await pass()
      menu.goBack()
      // Nor before the new one runs
      expect(menu.view()).toEqual({ kind: "friend", save })
      menu.host()
      menu.startAnew()
      const friend = await friendComes(menu)
      expect(kept()).toMatchObject({ game: friend.gameId })
      expect(kept().state.step).toBeLessThan(10)
      expect(friend.gameId).not.toBe(game)
    })
  })

  describe("where the friend's own copy of it is further on", () => {
    const players = ["p1", "p2"]
    const begun = {
      ...createGame(innWorld, { seed: 1, players }),
      playFrom: 30,
    }
    const game = createToken()
    const older = { state: { ...begun, step: 500 }, game }
    const LATER = writeSave({ ...begun, step: 900 }, { game })
    const save = { ...readSave(LATER) }
    const theirs = { step: 500, playFrom: 30 }
    const join = async () => {
      localStorage.setItem(KEY, LATER)
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      return menu
    }

    it("asks as they come in, and says how far each is", async () => {
      await openRoom("ABC234", older)
      const menu = await join()
      expect(menu.view()).toEqual({ kind: "replace", save, theirs })
    })

    it("is replaced once they say so, and saved as theirs goes on", async () => {
      const host = await openRoom("ABC234", older)
      const menu = await join()
      menu.replaceSave()
      expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
      menu.setReady(true)
      host.setReady(true)
      await pass()
      // Nothing is lost before there is something in its place.
      expect(localStorage.getItem(KEY)).toBe(LATER)
      expect(playing(menu).isSaved).toBe(false)
      run(menu)
      gameOf(host.view()).game.start()
      await pass(1000)
      expect(playing(menu).isSaved).toBe(true)
      expect(kept()).toMatchObject({ game, state: { playFrom: 30 } })
      expect(kept().state.step).toBeLessThan(530)
      await pass(6000)
      menu.goToMain()
      expect(kept().state.step).toBeGreaterThan(600)
      expect(kept().state.step).toBeLessThan(900)
    })

    it("stays if they go back, to be hosted by themselves", async () => {
      await openRoom("ABC234", older)
      const menu = await join()
      menu.goBack()
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      menu.goBack()
      expect(menu.view()).toEqual({ kind: "friend", save })
      menu.continueGame()
      const { state } = kept()
      await friendComes(menu)
      expect(state.step).toBe(900)
      expect(playing(menu).game.getFrame().current.step).toBeLessThan(930)
      expect(kept().state.step).toBeGreaterThanOrEqual(900)
    })

    it.each([500, 499])("isn't asked about at step %i of 500", async (step) => {
      await openRoom("ABC234", older)
      localStorage.setItem(KEY, writeSave({ ...begun, step }, { game }))
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
    })

    it("asks before they come into it as it runs, too", async () => {
      const host = await openRoom("ABC234", older)
      const first = await joinThem(host)
      const { game } = gameOf(host.view())
      first.dispose()
      game.start()
      await pass(1000)
      const menu = await join()
      const { step } = game.getFrame().current
      const view = menu.view()
      const theirs = (view.kind === "replace" && view.theirs) || older.state
      expect(menu.view()).toEqual({ kind: "replace", save, theirs })
      expect(theirs.step).toBeGreaterThan(515)
      expect(theirs.step).toBeLessThanOrEqual(step)
    })
  })

  describe("where the friend has another one saved", () => {
    const begun = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
    const other = { ...begun, step: 700 }
    const OTHER = writeSave(other, { game: createToken() })
    const save = { ok: true, state: other, game: expect.any(String) }
    const ask = { kind: "replace", save }
    const join = async () => {
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      return menu
    }

    it("asks once as they come in, while the host waits for nothing", async () => {
      localStorage.setItem(KEY, OTHER)
      const host = await openRoom()
      const menu = await join()
      expect(menu.view()).toEqual(ask)
      expect(host.view()).toMatchObject({ friend: { isReady: false } })
      host.setReady(true)
      await pass()
      expect(menu.view()).toEqual(ask)
      menu.replaceSave()
      expect(roomIn(menu.view())).toMatchObject({
        ...{ kind: "lobby", friend: { name: "Ana", isReady: true } },
      })
      menu.setReady(true)
      await pass()
      gameOf(host.view()).game.start()
      run(menu)
      // Nothing is lost before there is something in its place.
      expect(localStorage.getItem(KEY)).toBe(OTHER)
      await pass()
      expect(kept()).toMatchObject({ state: { step: expect.any(Number) } })
      expect(kept().state.step).toBeLessThan(10)
      playing(menu).game.stop()
      net.closeLinks()
      await pass(1000)
      expect(menu.view()).toMatchObject({ kind: "playing", isSaved: true })
    })

    it("asks again in the same window, for the one that is saved by then", async () => {
      const host = await openRoom()
      const menu = await joinThem(host)
      run(menu)
      gameOf(host.view()).game.start()
      await pass(1000)
      menu.goToMain()
      localStorage.setItem(KEY, OTHER)
      window.location.hash = "room=ABC234"
      window.dispatchEvent(new HashChangeEvent("hashchange"))
      menu.join("ABC234")
      await pass()
      expect(menu.view()).toEqual(ask)
      menu.replaceSave()
      expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    })

    it.each([
      ["leaves", "gameOver", (leave: () => void) => leave()],
      ["is gone", "gameLost", () => (net.setBroker("down"), net.closeLinks())],
    ] as const)(
      "says nothing of saving if the host %s before they have answered",
      async (_, problem, end) => {
        const host = await openRoom()
        const first = await joinThem(host)
        first.goToMain()
        localStorage.setItem(KEY, OTHER)
        const menu = await join()
        expect(menu.view()).toEqual(ask)
        end(host.leave)
        await pass(130_000)
        expect(menu.view()).toStrictEqual({
          ...{ kind: "room", role: "guest" },
          room: { kind: "failed", problem },
        })
      },
    )

    it("puts aside what can't be read, but only once they have said so", async () => {
      const NEWER = JSON.stringify({ version: 999, state: {} })
      localStorage.setItem(KEY, NEWER)
      const host = await openRoom()
      const menu = await join()
      const save = { ok: false, problem: "newer" }
      expect(menu.view()).toEqual({ kind: "replace", save })
      menu.replaceSave()
      menu.setReady(true)
      host.setReady(true)
      await pass()
      run(menu)
      gameOf(host.view()).game.start()
      await pass(1000)
      expect(playing(menu).isSaved).toBe(true)
      expect(kept().state.step).toBeLessThan(100)
      expect(localStorage.getItem(`${KEY}/unreadable`)).toBe(NEWER)
    })

    it("asks before they come into a game that runs, and can go back", async () => {
      const host = await openRoom()
      const first = await joinThem(host)
      gameOf(host.view()).game.start()
      first.goToMain()
      first.dispose()
      localStorage.setItem(KEY, OTHER)
      const menu = await join()
      const { step } = gameOf(host.view()).game.getFrame().current
      expect(menu.view()).toEqual(ask)
      await pass(1000)
      expect(menu.view()).toEqual(ask)
      // The host plays on meanwhile.
      const { current } = gameOf(host.view()).game.getFrame()
      expect(current.step).toBeGreaterThan(step + 15)
      menu.goBack()
      // It was about a room that they aren't in any more.
      menu.replaceSave()
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      await pass()
      expect(host.view()).toMatchObject({ news: { kind: "left" } })
      expect(localStorage.getItem(KEY)).toBe(OTHER)

      menu.join("ABC234")
      await pass()
      menu.replaceSave()
      expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    })
  })

  it("is the friend's own one again if they have it saved, without asking", async () => {
    const host = await openRoom()
    const first = await joinThem(host)
    run(first)
    gameOf(host.view()).game.start()
    await pass(2000)
    first.goToMain()
    const { step } = kept().state
    await pass(1000)
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    expect(menu.views.map(({ kind }) => kind)).not.toContain("replace")
    // Before anything new has come
    const back = menu.views.find(({ kind }) => kind === "playing")
    expect(back).toMatchObject({ isSaved: true })
    run(menu)
    await pass(6000)
    expect(kept().state.step).toBeGreaterThan(step)
  })

  it("can be left by a friend even if their copy can't be made", async () => {
    const host = await openRoom()
    const menu = await joinThem(host)
    run(menu)
    const { game } = gameOf(host.view())
    game.start()
    await pass(200)
    vi.spyOn(swap, "swapPlayers").mockImplementation(() => {
      throw new TypeError("No such player")
    })
    await pass(6000)
    expect(playing(menu).isSaved).toBe(false)
    menu.goToMain()
    expect(menu.view()).toMatchObject({ kind: "main" })
    expect(menu.isOnline()).toBe(false)
  })

  it("goes on for a friend whose browser has a later save by now", async () => {
    const host = await openRoom()
    const menu = await joinThem(host)
    const { game } = gameOf(host.view())
    run(menu)
    game.start()
    await pass(6000)
    // As of the host, in another window of the same browser
    const other = writeSave(
      createGame(innWorld, { seed: 2, players: ["p1", "p2"] }),
    )
    localStorage.setItem(KEY, other)
    window.dispatchEvent(new Event("storage"))
    await pass(6000)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
    expect(localStorage.getItem(KEY)).toBe(other)
  })
})
