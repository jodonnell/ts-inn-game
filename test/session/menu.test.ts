// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { codeInLink, createToken } from "@/src/net/rooms"
import { createMemory } from "@/src/session/memory"
import { createMenu, type MenuView } from "@/src/session/menu"
import {
  hostRoom,
  joinRoom,
  type RoomView,
  type SavedGame,
} from "@/src/session/room"
import { writeSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import * as swap from "@/src/save/swap"
import { NO_INPUT } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import { PLAYERS } from "@/src/session/together"
import { createFakeNetwork } from "../net/fakeNetwork"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

vi.mock("@/src/save/swap", { spy: true })
const { swapPlayers } = swap

let net: ReturnType<typeof createFakeNetwork>
let stops: (() => void)[]
const reload = vi.fn()
beforeEach(() => {
  vi.useFakeTimers()
  net = createFakeNetwork()
  stops = []
  localStorage.clear()
  sessionStorage.clear()
  window.history.replaceState(null, "", "/?new")
})
afterEach(() => {
  stops.forEach((stop) => stop())
  vi.useRealTimers()
})

const pass = async (ms = 100) => void (await vi.advanceTimersByTimeAsync(ms))
const controls = { update() {}, release() {}, takeInput: () => NO_INPUT }
const shared = {
  ...{ controls, seed: () => 7 },
  openTransport: (code: string) => net.openTransport(code),
}

const openMenu = (address = "/?new") => {
  window.history.replaceState(null, "", address)
  const views: MenuView[] = []
  const menu = createMenu({
    ...{ ...shared, memory: createMemory(), reload },
    onChange: (view) => views.push(view),
  })
  stops.push(menu.dispose)
  expect(views).toEqual([])
  const add = vi.spyOn(window, "addEventListener")
  menu.open()
  const goes = add.mock.calls.filter(([type]) => type === "pagehide")
  add.mockRestore()
  /** Closes this window alone, where the others are in the same page. */
  const close = () => {
    for (const [, listener] of goes)
      (listener as (event: Event) => void)(new Event("pagehide"))
    menu.dispose()
  }
  return { ...menu, close, views, view: () => views.at(-1)! }
}

/** A friend's room, on another computer. */
const openRoom = async (code = "ABC234", from?: SavedGame) => {
  const views: RoomView[] = []
  const room = hostRoom({
    ...{ ...shared, from, name: "Ana", makeCode: () => code },
    onChange: (view) => views.push(view),
  })
  stops.push(room.leave)
  await pass()
  return { ...room, view: () => views.at(-1)! }
}

const roomIn = (view: MenuView) => (view.kind === "room" ? view.room : null)

describe("the menu", () => {
  it("leads from screen to screen and back, and reaches for nobody", async () => {
    const menu = openMenu()
    const add = vi.spyOn(Storage.prototype, "setItem")
    expect(menu.views).toEqual([{ kind: "main" }])
    menu.withFriend()
    expect(menu.view()).toEqual({ kind: "friend" })
    menu.enterCode()
    expect(menu.view()).toEqual({ kind: "join", code: "" })
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "friend" })
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "main" })
    menu.goBack()
    expect(menu.views).toHaveLength(5)
    await pass(1000)
    expect(net.peers).toEqual([])
    expect(add).not.toHaveBeenCalled()
  })

  it("hosts and joins only from the screens that offer it", async () => {
    const menu = openMenu()
    menu.host()
    expect(menu.join("ABC234")).toBe(false)
    await pass()
    expect(menu.views).toEqual([{ kind: "main" }])
    expect(menu.isOnline()).toBe(false)
    expect(net.peers).toEqual([])
  })

  it("starts a game alone, once", () => {
    const menu = openMenu()
    menu.playAlone()
    menu.playAlone()
    menu.goBack()
    expect(menu.views).toHaveLength(2)
    const view = menu.view()
    expect(view).toMatchObject({ kind: "playing", seat: 1, friend: null })
    if (view.kind !== "playing") return
    const { players, playFrom } = view.game.getFrame().current
    expect(players).toHaveLength(1)
    expect(playFrom).toBeNull()
  })

  it("opens a room under the player's name", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.setName(" Bo ")
    menu.host()
    menu.host()
    expect(menu.view()).toMatchObject({
      ...{ kind: "room", role: "host", room: { kind: "connecting" } },
    })
    await pass()
    const room = roomIn(menu.view())
    expect(room).toMatchObject({ kind: "lobby", friend: null })
    expect(net.peers).toHaveLength(1)
    expect(createMemory().name()).toBe("Bo")
    // A reload can't bring it back, so the address doesn't promise it.
    expect(window.location.hash).toBe("")

    menu.goBack()
    expect(menu.view()).toEqual({ kind: "friend" })
    await pass(1000)
    expect(menu.view()).toEqual({ kind: "friend" })
    expect(net.peers[0].destroyed).toBe(true)
  })
})

describe("a game alone that was saved", () => {
  afterEach(() => void vi.restoreAllMocks())

  const KEY = "inn-game/save/alone"
  const saved = {
    ...createGame(innWorld, { seed: 1, players: ["p1"], scene: true }),
    ...{ step: 500, playFrom: 30 },
  }
  const NEWER = JSON.stringify({ version: 999, state: {} })
  const keep = () => localStorage.setItem(KEY, writeSave(saved))
  /** The state of the game that is shown, after it ran for a moment. */
  const play = async (menu: ReturnType<typeof openMenu>) => {
    const view = menu.view()
    if (view.kind !== "playing") throw new Error(`It shows ${view.kind}`)
    stops.push(view.game.stop)
    const { current } = view.game.getFrame()
    view.game.start()
    await pass(200)
    return current
  }
  const stepKept = () => {
    const read = readSave(localStorage.getItem(KEY))
    return read.ok ? read.state.step : read.problem
  }

  it("is offered, and goes on from where it was", async () => {
    keep()
    const menu = openMenu()
    expect(menu.views).toEqual([
      { kind: "main", save: { ok: true, state: saved } },
    ])
    menu.continueGame()
    menu.continueGame()
    expect(menu.views).toHaveLength(2)
    expect(menu.view()).toMatchObject({ seat: 1, friend: null })
    // The menu over it can be opened before its first step.
    expect(menu.view()).toMatchObject({ isSaved: true })
    expect(await play(menu)).toEqual(saved)
  })

  it("is saved while it runs, and is offered as it is left", async () => {
    const menu = openMenu()
    menu.playAlone()
    expect(localStorage).toHaveLength(0)
    expect(menu.view()).toMatchObject({ isSaved: false })
    await play(menu)
    expect(stepKept()).toBe(1)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: true })
    const { game } = menu.view() as Extract<MenuView, { kind: "playing" }>
    await pass(1000)
    const { current } = game.getFrame()
    menu.goToMain()
    expect(menu.view()).toEqual({
      ...{ kind: "main", save: { ok: true, state: current } },
    })
    // Nothing more comes of it, even if it still ran.
    await pass(20_000)
    expect(stepKept()).toBe(current.step)
  })

  it("is offered wherever the way leads back to the first screen", async () => {
    keep()
    const menu = openMenu("/?new#room=ABC234")
    menu.goBack()
    menu.goBack()
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: true } })
  })

  it("is saved as a link leads away from it, or the page closes", async () => {
    const menu = openMenu()
    menu.playAlone()
    await play(menu)
    await pass(1000)
    window.location.hash = "room=XYZ789"
    window.dispatchEvent(new HashChangeEvent("hashchange"))
    expect(menu.view()).toMatchObject({ kind: "join" })
    const step = stepKept()
    expect(step).toBeGreaterThan(15)

    const next = openMenu()
    next.continueGame()
    await play(next)
    await pass(1000)
    next.dispose()
    expect(stepKept()).toBeGreaterThan(Number(step) + 15)
  })

  it("isn't replaced by a new one before the player has said so", async () => {
    keep()
    const menu = openMenu()
    menu.startAnew()
    menu.playAlone()
    const save = { ok: true, state: saved }
    expect(menu.views.slice(1)).toEqual([{ kind: "anew", save }])
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.playAlone()
    menu.startAnew()
    menu.startAnew()
    expect(menu.views).toHaveLength(5)
    // Nor before the new one runs: it may not be possible to draw it.
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main", save })

    menu.playAlone()
    menu.startAnew()
    expect(await play(menu)).toMatchObject({ step: 0, playFrom: null })
    expect(stepKept()).toBe(1)
  })

  it("stays as it is when it can't be read, until the player gives it up", async () => {
    localStorage.setItem(KEY, NEWER)
    const save = { ok: false, problem: "newer" }
    const menu = openMenu()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.continueGame()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.playAlone()
    expect(menu.view()).toEqual({ kind: "anew", save })
    menu.startAnew()
    expect(localStorage.getItem(KEY)).toBe(NEWER)
    await play(menu)
    expect(stepKept()).toBe(1)
  })

  it("goes by what another window has saved since the menu came up", () => {
    const menu = openMenu()
    keep()
    menu.playAlone()
    expect(menu.view()).toMatchObject({ kind: "anew", save: { ok: true } })
    menu.goBack()
    localStorage.setItem(KEY, NEWER)
    menu.continueGame()
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: false } })
  })

  it("ends once another window goes on with it, and says so", async () => {
    keep()
    const old = openMenu()
    old.continueGame()
    await play(old)
    const other = openMenu()
    other.continueGame()
    await play(other)
    window.dispatchEvent(new Event("storage"))
    await pass(0)
    expect(other.view()).toMatchObject({ kind: "playing", isSaved: true })
    const save = { ok: true, state: { step: stepKept() } }
    expect(old.view()).toMatchObject({ kind: "main", save, wentOn: true })
    // It is said once, and the newer game can be gone on with here.
    old.withFriend()
    old.goBack()
    expect(old.view()).not.toHaveProperty("wentOn")
    old.continueGame()
    expect(old.view()).toMatchObject({ kind: "playing" })
  })

  it.each(["continueGame", "startAnew"] as const)(
    "is the newer window's at once, before that has run: %s",
    async (way) => {
      keep()
      const old = openMenu()
      old.continueGame()
      await play(old)
      const other = openMenu()
      if (way === "startAnew") other.playAlone()
      other[way]()
      // The old one would save again meanwhile.
      await pass(6000)
      expect(old.view()).toMatchObject({ kind: "main", wentOn: true })
      await play(other)
      expect(other.view()).toMatchObject({ kind: "playing", isSaved: true })
    },
  )

  it("asks again if another window has saved since the question", async () => {
    keep()
    const menu = openMenu()
    menu.playAlone()
    const later = { ...saved, step: 900 }
    localStorage.setItem(KEY, writeSave(later))
    menu.startAnew()
    const save = { ok: true, state: later }
    expect(menu.view()).toEqual({ kind: "anew", save, hasChanged: true })
    menu.startAnew()
    await play(menu)
    expect(stepKept()).toBe(1)
  })

  it("goes on in one of two windows that start anew at once", async () => {
    const windows = [openMenu(), openMenu()]
    windows.forEach((menu) => menu.playAlone())
    await Promise.all(windows.map(play))
    await pass(6000)
    expect(windows.map((menu) => menu.view().kind)).toEqual(["playing", "main"])
    expect(windows[1].view()).toMatchObject({
      save: { ok: true },
      wentOn: true,
    })
    // What the one that lost out does then changes nothing.
    const step = Number(stepKept())
    windows[1].close()
    expect(stepKept()).toBe(step)
    windows[0].goToMain()
    expect(windows[0].view()).not.toHaveProperty("wentOn")
    expect(stepKept()).toBeGreaterThan(step)
  })

  it("says so too if the player leaves before it was noticed", async () => {
    const menu = openMenu()
    menu.playAlone()
    await play(menu)
    keep()
    menu.goToMain()
    const save = { ok: true, state: saved }
    expect(menu.view()).toEqual({ kind: "main", save, wentOn: true })
  })

  it("says nothing of it where no game has ended", () => {
    const menu = openMenu()
    keep()
    menu.withFriend()
    menu.goBack()
    expect(menu.view()).not.toHaveProperty("wentOn")
  })

  it("says so when the very first save after Continue fails", async () => {
    keep()
    const menu = openMenu()
    menu.continueGame()
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    await play(menu)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
  })

  it("doesn't promise on Continue what the browser can't keep", () => {
    keep()
    const menu = openMenu()
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    menu.continueGame()
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
  })

  it("is played without being saved where the browser keeps nothing", async () => {
    vi.spyOn(window, "localStorage", "get").mockImplementation(() => {
      throw new DOMException("No", "SecurityError")
    })
    const menu = openMenu()
    expect(menu.view()).toEqual({ kind: "main" })
    menu.playAlone()
    await play(menu)
    await pass(6000)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
  })

  it("has nothing to do with a game with a friend", async () => {
    keep()
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    if (room?.kind !== "lobby") throw new Error("There is no lobby")
    const friend = joinRoom({
      ...{ ...shared, code: room.code, name: "Bo", token: createToken() },
      onChange() {},
    })
    stops.push(friend.leave)
    await pass()
    menu.setReady(true)
    friend.setReady(true)
    await pass()
    await play(menu)
    await pass(6000)
    menu.goToMain()
    expect(stepKept()).toBe(500)
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: true } })
  })
})

describe("a code of a saved game", () => {
  const alone = {
    ...createGame(innWorld, { seed: 1, players: ["p1"] }),
    ...{ step: 500 },
  }
  const both = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
  const ALONE = "inn-game/save/alone"
  const TOGETHER = "inn-game/save/together"
  // What packs and reads a code has nothing to do with the timers.
  beforeEach(() => void vi.useRealTimers())

  it("is made of the game alone, as it is kept now", async () => {
    const menu = openMenu()
    localStorage.setItem(ALONE, writeSave(alone, { window: "w" }))
    menu.getCode()
    await vi.waitFor(() =>
      expect(menu.view()).toEqual({ kind: "code", code: expect.anything() }),
    )
    expect(menu.view()).toEqual({
      ...{ kind: "code", code: await writeSaveCode(alone) },
    })
  })

  it("is made of the game with a friend where that is offered", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    localStorage.setItem(TOGETHER, writeSave(both, { game: G1 }))
    const menu = openMenu()
    menu.withFriend()
    menu.getCode()
    await vi.waitFor(() => expect(menu.view()).toMatchObject({ kind: "code" }))
    const code = await writeSaveCode(both, G1)
    expect(menu.view()).toEqual({ kind: "code", code, isTogether: true })
  })

  it("is made only where that game is offered", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    const menu = openMenu()
    menu.withFriend()
    menu.enterCode()
    await menu.getCode()
    expect(menu.view()).toMatchObject({ kind: "join" })
  })

  it("isn't made of what can't be read by now, which is shown instead", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    localStorage.setItem(TOGETHER, writeSave(both))
    const menu = openMenu()
    localStorage.setItem(ALONE, "{")
    const save = { ok: false, problem: "notASave" }
    await menu.getCode()
    expect(menu.view()).toEqual({ kind: "main", save })
    menu.withFriend()
    localStorage.setItem(TOGETHER, "{")
    await menu.getCode()
    expect(menu.view()).toEqual({ kind: "friend", save })
  })

  it("isn't shown any more to who has gone elsewhere meanwhile", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    const menu = openMenu()
    const making = menu.getCode()
    menu.withFriend()
    await making
    expect(menu.view()).toEqual({ kind: "friend" })
  })

  it("leads back to where that game is offered", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    localStorage.setItem(TOGETHER, writeSave(both))
    const menu = openMenu()
    const start = menu.view()
    await menu.getCode()
    menu.goBack()
    expect(menu.view()).toEqual(start)
    menu.withFriend()
    const friend = menu.view()
    await menu.getCode()
    menu.goBack()
    expect(menu.view()).toEqual(friend)
  })

  it("can be entered from the first screen, or not after all", () => {
    const menu = openMenu()
    menu.enterSaveCode()
    expect(menu.view()).toEqual({ kind: "bringIn" })
    menu.goBack()
    expect(menu.view()).toEqual({ kind: "main" })
    menu.withFriend()
    menu.enterSaveCode()
    expect(menu.view()).toEqual({ kind: "friend" })
  })

  it("brings in a game alone, to be gone on with", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    await menu.bringIn((await writeSaveCode(alone))!)
    const save = { ok: true, state: alone }
    expect(menu.view()).toEqual({ kind: "main", save })
    expect(readSave(localStorage.getItem(ALONE))).toEqual(save)
  })

  it("brings in a game with a friend, still known as the same one", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    await menu.bringIn((await writeSaveCode(both, G1))!)
    const save = { ok: true, state: both, game: G1 }
    expect(menu.view()).toEqual({ kind: "friend", save })
    expect(localStorage.getItem(ALONE)).toBeNull()
  })

  it("says what is wrong with it, as often as it is tried", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    const { length } = menu.views
    await menu.bringIn("Hello!")
    await menu.bringIn("Hello!")
    const view = { kind: "bringIn", problem: "notACode" }
    expect(menu.views.slice(length)).toEqual([view, view])
  })

  it("is damaged if others play in it than here", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    for (const players of [["ann"], ["p1", "ann"], ["p1", "p2", "p3"]]) {
      const other = createGame(innWorld, { seed: 1, players })
      await menu.bringIn((await writeSaveCode(other))!)
      expect(menu.view()).toEqual({ kind: "bringIn", problem: "damaged" })
    }
    expect(localStorage).toHaveLength(0)
  })

  const bringIn = async (
    menu: ReturnType<typeof openMenu>,
    ...save: Parameters<typeof writeSaveCode>
  ) => {
    menu.enterSaveCode()
    await menu.bringIn((await writeSaveCode(...save))!)
  }

  it("asks before it takes the place of a game that is saved", async () => {
    const older = writeSave({ ...alone, step: 900 })
    localStorage.setItem(ALONE, older)
    localStorage.setItem(TOGETHER, writeSave(both))
    const menu = openMenu()
    await bringIn(menu, alone)
    expect(menu.view()).toEqual({
      ...{
        kind: "takeOver",
        save: { ok: true, state: { ...alone, step: 900 } },
      },
      brought: { ok: true, state: alone },
    })
    expect(localStorage.getItem(ALONE)).toBe(older)
  })

  it("asks that of a game with a friend too, and says that it is one", async () => {
    localStorage.setItem(TOGETHER, writeSave(both))
    const menu = openMenu()
    await bringIn(menu, both)
    expect(menu.view()).toMatchObject({ kind: "takeOver", isTogether: true })
  })

  it("leaves the saved game alone if the player goes back", async () => {
    const own = writeSave({ ...alone, step: 900 })
    localStorage.setItem(ALONE, own)
    const menu = openMenu()
    const start = menu.view()
    await bringIn(menu, alone)
    expect(menu.view()).toMatchObject({ kind: "takeOver" })
    menu.goBack()
    expect(menu.view()).toEqual(start)
    expect(localStorage.getItem(ALONE)).toBe(own)
  })

  it("takes its place once the player says so", async () => {
    localStorage.setItem(ALONE, writeSave({ ...alone, step: 900 }))
    const menu = openMenu()
    await bringIn(menu, alone)
    menu.replaceSave()
    const save = { ok: true, state: alone }
    expect(menu.view()).toEqual({ kind: "main", save })
    expect(readSave(localStorage.getItem(ALONE))).toEqual(save)
  })

  it("takes its place in the same game too, from which it goes back", async () => {
    const later = { ...both, step: 900 }
    localStorage.setItem(TOGETHER, writeSave(later, { game: G1 }))
    const menu = openMenu()
    await bringIn(menu, both, G1)
    menu.replaceSave()
    const save = { ok: true, state: both, game: G1 }
    expect(menu.view()).toEqual({ kind: "friend", save })
  })

  it("puts aside what couldn't be read, but only once the player says so", async () => {
    localStorage.setItem(ALONE, "{")
    const menu = openMenu()
    await bringIn(menu, alone)
    const save = { ok: false, problem: "notASave" }
    expect(menu.view()).toMatchObject({ kind: "takeOver", save })
    expect(localStorage.getItem(ALONE)).toBe("{")
    menu.replaceSave()
    expect(menu.view()).toMatchObject({ kind: "main", save: { ok: true } })
    expect(localStorage.getItem(`${ALONE}/unreadable`)).toBe("{")
  })

  it("asks again if another window has saved since the question", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    const menu = openMenu()
    await bringIn(menu, alone)
    expect(menu.view()).not.toHaveProperty("hasChanged")
    const later = { ...alone, step: 900 }
    localStorage.setItem(ALONE, writeSave(later))
    menu.replaceSave()
    const save = { ok: true, state: later }
    expect(menu.view()).toMatchObject({
      kind: "takeOver",
      save,
      hasChanged: true,
    })
    menu.replaceSave()
    expect(menu.view()).toMatchObject({ kind: "main", save: { state: alone } })
  })

  it("says so where the browser can't keep it", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    const menu = openMenu()
    await bringIn(menu, alone)
    vi.restoreAllMocks()
    expect(menu.view()).toEqual({ kind: "bringIn", problem: "notKept" })
  })

  it("isn't brought in any more for who has gone elsewhere meanwhile", async () => {
    const code = (await writeSaveCode(alone))!
    const menu = openMenu()
    menu.enterSaveCode()
    const reading = [menu.bringIn(code), menu.bringIn("Hello!")]
    menu.goBack()
    await Promise.all(reading)
    expect(menu.view()).toEqual({ kind: "main" })
    expect(localStorage).toHaveLength(0)
  })

  it("ends the game that it takes the place of in any other window", async () => {
    localStorage.setItem(ALONE, writeSave(alone))
    const old = openMenu()
    old.continueGame()
    expect(old.view()).toMatchObject({ kind: "playing" })
    const menu = openMenu()
    await bringIn(menu, alone)
    menu.replaceSave()
    window.dispatchEvent(new Event("storage"))
    await vi.waitFor(() =>
      expect(old.view()).toMatchObject({ kind: "main", wentOn: true }),
    )
  })
})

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

describe("joining", () => {
  it.each(["abc 234", " ABC-234", "https://a.example/?new#room=ABC234"])(
    "works with what is typed: %s",
    async (typed) => {
      const host = await openRoom()
      const menu = openMenu()
      menu.setName("Bo")
      menu.withFriend()
      menu.enterCode()
      expect(menu.join(typed)).toBe(true)
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ friend: { name: "Ana" } })
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
      // So that a reload leads back here
      expect(codeInLink(window.location.href)).toBe("ABC234")
      expect(window.location.search).toBe("?new")

      menu.goBack()
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      await pass()
      expect(host.view()).toMatchObject({ friend: null })
      menu.goBack()
      expect(window.location.href).not.toContain("#")
    },
  )

  it.each(["", "ABC23", "hello there", "ABC10O"])(
    "is refused for what can't be a code: %j",
    (typed) => {
      const menu = openMenu()
      menu.withFriend()
      menu.enterCode()
      expect(menu.join(typed)).toBe(false)
      expect(menu.view()).toEqual({ kind: "join", code: "" })
      expect(net.peers).toEqual([])
    },
  )

  it("asks first, with the code filled in, when a link is opened", async () => {
    const menu = openMenu("/?new#room=abc234")
    expect(menu.views).toEqual([{ kind: "join", code: "ABC234" }])
    await pass(1000)
    expect(net.peers).toEqual([])
    expect(openMenu("/?new#room=nope").views).toEqual([{ kind: "main" }])
  })

  it("can be tried again, or given up for the menu", async () => {
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    expect(roomIn(menu.view())).toEqual({
      ...{ kind: "failed", problem: "nobodyThere" },
    })
    await openRoom()
    menu.tryAgain()
    expect(roomIn(menu.view())).toMatchObject({ kind: "connecting" })
    menu.tryAgain()
    await pass()
    expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
    expect(net.peers).toHaveLength(3)
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
    expect(window.location.hash).toBe("")
  })

  it("gets this window its place back after a reload", async () => {
    const host = await openRoom()
    const first = openMenu("/?new#room=ABC234")
    first.join("ABC234")
    await pass()
    // It is gone before it can say so.
    net.cutLinks()
    const back = openMenu("/?new#room=ABC234")
    back.join("ABC234")
    await pass()
    expect(roomIn(back.view())).toMatchObject({ kind: "lobby" })
    expect(host.view()).toMatchObject({ friend: { isReady: false } })
  })

  it("can get its place back in a new window, if the page was closed", async () => {
    const close = () => {
      window.dispatchEvent(new Event("pagehide"))
      // What belongs to a window goes with it.
      sessionStorage.clear()
    }
    const menu = openMenu("/?new#room=ABC234")
    close()
    expect(localStorage).toHaveLength(0)

    menu.join("ABC234")
    const token = createMemory().tokenFor("ABC234")
    close()
    expect(createMemory().tokenFor("ABC234")).toBe(token)
    menu.dispose()
    close()
    expect(localStorage).toHaveLength(0)
  })

  it.each(["tryAgain", "goBack"] as const)(
    "gets in beside its old window once that is closed: %s",
    async (way) => {
      const host = await openRoom()
      const old = openMenu("/?new#room=ABC234")
      old.setName("Bo")
      old.join("ABC234")
      await pass()
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
      const kept = sessionStorage.getItem("inn-game/room")!

      // The link opened again, in a window beside it
      sessionStorage.clear()
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      const full = { kind: "failed", problem: "full" }
      expect(roomIn(menu.view())).toEqual(full)
      const own = sessionStorage.getItem("inn-game/room")
      sessionStorage.setItem("inn-game/room", kept)
      old.close()
      net.closeLinks()
      if (own === null) sessionStorage.clear()
      else sessionStorage.setItem("inn-game/room", own)
      await pass()

      if (way === "goBack") menu.goBack()
      if (way === "goBack") menu.join("ABC234")
      else menu.tryAgain()
      await pass()
      expect(roomIn(menu.view())).toMatchObject({ kind: "lobby" })
      expect(host.view()).toMatchObject({ friend: { name: "Bo" } })
    },
  )

  it("has the page reload for another version, as it may be old", async () => {
    net
      .openTransport()
      .listen((link) => link.send({ kind: "hello", version: 1 }))
    await pass()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    expect(reload).not.toHaveBeenCalled()
    menu.tryAgain()
    expect(reload).toHaveBeenCalledOnce()
    expect(codeInLink(window.location.href)).toBe("ABC234")
  })
})

describe("a link opened in a page that is already there", () => {
  const follow = (code: string) => {
    window.location.hash = `room=${code}`
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  }

  it("leads to the join screen, from anywhere", async () => {
    for (const prepare of [
      () => {},
      (menu: ReturnType<typeof openMenu>) => menu.playAlone(),
      (menu: ReturnType<typeof openMenu>) => {
        menu.withFriend()
        menu.host()
      },
    ]) {
      const menu = openMenu()
      prepare(menu)
      await pass()
      follow("XYZ789")
      expect(menu.view()).toEqual({ kind: "join", code: "XYZ789" })
      menu.dispose()
    }
    await pass(1000)
    expect(net.peers.every(({ destroyed }) => destroyed)).toBe(true)
  })

  it("leads back to a room left before, while another is opening or failed", async () => {
    for (const broker of ["up", "down"] as const) {
      net.setBroker("up")
      const menu = openMenu("/?new#room=ABC234")
      menu.join("ABC234")
      await pass()
      menu.goToMain()
      net.setBroker(broker)
      menu.withFriend()
      menu.host()
      if (broker === "down") await pass()
      expect(roomIn(menu.view())?.kind).toBe(
        broker === "up" ? "connecting" : "failed",
      )
      follow("ABC234")
      expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
      menu.dispose()
    }
  })

  it("does nothing in the room it leads to", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    const { length } = menu.views
    follow("nope")
    if (room?.kind === "lobby") follow(room.code)
    await pass()
    expect(menu.views).toHaveLength(length)
    expect(window.location.hash).toBe("")
  })
})

describe("a link to the room that this window is in", () => {
  const follow = (code: string) => {
    window.location.hash = `room=${code}`
    window.dispatchEvent(new HashChangeEvent("hashchange"))
  }

  it("leads to the join screen again once the room was left", async () => {
    await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    menu.goToMain()
    follow("ABC234")
    expect(menu.view()).toEqual({ kind: "join", code: "ABC234" })
  })

  it("stays in the address for a friend, so that a reload leads back", async () => {
    await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    const { length } = menu.views
    follow("ABC234")
    expect(menu.views).toHaveLength(length)
    expect(codeInLink(window.location.href)).toBe("ABC234")
  })

  it("leaves the address of a host in the game too, and the game goes on", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const room = roomIn(menu.view())
    if (room?.kind !== "lobby") throw new Error("There is no room")
    const friend = joinRoom({
      ...{ ...shared, name: "Bo", token: createToken(), code: room.code },
      onChange() {},
    })
    stops.push(friend.leave)
    await pass()
    friend.setReady(true)
    menu.setReady(true)
    await pass()
    expect(menu.view()).toMatchObject({ kind: "playing", seat: 1 })
    const { length } = menu.views
    follow(room.code)
    expect(menu.views).toHaveLength(length)
    expect(window.location.hash).toBe("")
  })
})

describe("playing with a friend", () => {
  it("starts for both once both are ready, and can be left", async () => {
    const host = await openRoom()
    const menu = openMenu("/?new#room=ABC234")
    menu.join("ABC234")
    await pass()
    menu.setReady(true)
    host.setReady(true)
    await pass()
    expect(menu.view()).toMatchObject({
      ...{ kind: "playing", seat: 2, friend: "Ana", isLost: false },
    })
    expect(menu.isOnline()).toBe(true)
    menu.goBack()
    expect(menu.view().kind).toBe("playing")
    menu.goToMain()
    expect(menu.view()).toEqual({ kind: "main" })
    expect(menu.isOnline()).toBe(false)
  })

  it("leaves nothing running once the page is done with it", async () => {
    const menu = openMenu()
    menu.withFriend()
    menu.host()
    await pass()
    const { length } = menu.views
    menu.dispose()
    window.location.hash = "room=XYZ789"
    window.dispatchEvent(new HashChangeEvent("hashchange"))
    await pass(1000)
    expect(menu.views).toHaveLength(length)
    expect(vi.getTimerCount()).toBe(0)
  })
})
