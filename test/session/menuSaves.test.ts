// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { createToken } from "@/src/net/rooms"
import type { MenuView } from "@/src/session/menu"
import { joinRoom } from "@/src/session/room"
import { writeSaveCode } from "@/src/save/code"
import { readSave, writeSave } from "@/src/save/format"
import { pageOf } from "@/src/sim/report"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"
import { stops, pass, shared, openMenu, roomIn } from "./openedMenu"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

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

  it("stays as it is while a game is only tried out, which isn't saved", async () => {
    const tried = { ...saved, step: 4000 }
    keep()
    const before = localStorage.getItem(KEY)
    const menu = openMenu("/?new", () => tried)
    // Nothing is lost, so it doesn't ask.
    menu.playAlone()
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    expect(await play(menu)).toEqual(tried)
    await pass(20_000)
    expect(menu.view()).toMatchObject({ kind: "playing", isSaved: false })
    expect(localStorage.getItem(KEY)).toBe(before)
    menu.goToMain()
    expect(localStorage.getItem(KEY)).toBe(before)
    // The saved one can still be gone on with, and is saved.
    menu.continueGame()
    expect(await play(menu)).toEqual(saved)
    await pass(6000)
    expect(stepKept()).toBeGreaterThan(saved.step)
  })

  it("isn't made by a game that is tried out where there was none", async () => {
    const menu = openMenu("/?new", () => saved)
    menu.playAlone()
    await play(menu)
    await pass(6000)
    menu.goToMain()
    expect(localStorage).toHaveLength(0)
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

  it("can begin on the second day, and is saved as any other", async () => {
    const menu = openMenu()
    menu.skipToSaturday()
    menu.skipToSaturday()
    expect(menu.views).toHaveLength(2)
    expect(menu.view()).toMatchObject({ seat: 1, friend: null, isSaved: false })
    const begun = await play(menu)
    expect(begun.players.map(pageOf)).toEqual(["report"])
    expect(stepKept()).toBe(begun.step + 1)
    menu.goToMain()

    // The next one takes its place, once the player has said so.
    menu.skipToSaturday()
    expect(menu.view()).toMatchObject({ kind: "anew", save: { ok: true } })
    menu.skipToSaturday()
    expect((await play(menu)).players.map(pageOf)).toEqual(["report"])
  })

  it("begins on the first day again if the player goes back from the second", async () => {
    keep()
    const menu = openMenu()
    menu.skipToSaturday()
    menu.startAnew()
    expect(await play(menu)).toMatchObject({ step: 0, playFrom: null })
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
    await vi.waitFor(() => expect(menu.view()).toMatchObject({ kind: "code" }))
    expect(menu.view()).toEqual({
      ...{ kind: "code", code: await writeSaveCode(alone) },
      at: { step: alone.step, playFrom: alone.playFrom },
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
    const at = { step: both.step, playFrom: both.playFrom }
    expect(menu.view()).toEqual({ kind: "code", code, at, isTogether: true })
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

describe("a file of a saved game", () => {
  const alone = {
    ...createGame(innWorld, { seed: 1, players: ["p1"] }),
    ...{ step: 500 },
  }
  const later = { ...alone, step: 900 }
  const both = createGame(innWorld, { seed: 1, players: ["p1", "p2"] })
  const ALONE = "inn-game/save/alone"
  beforeEach(() => void vi.useRealTimers())

  const fileWith = (text: string) => ({
    ...{ size: text.length, text: async () => text },
  })
  const fileOf = async (...save: Parameters<typeof writeSaveCode>) =>
    fileWith((await writeSaveCode(...save))!)

  it("brings in a game, to be gone on with", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    await menu.bringInFile(await fileOf(alone))
    const save = { ok: true, state: alone }
    expect(menu.view()).toEqual({ kind: "main", save })
    expect(readSave(localStorage.getItem(ALONE))).toEqual(save)
  })

  it("brings in one with a friend, still known as the same", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    await menu.bringInFile(await fileOf(both, G1))
    const save = { ok: true, state: both, game: G1 }
    expect(menu.view()).toEqual({ kind: "friend", save })
  })

  it("says what is wrong with it, and that it was a file", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    const wrong = (problem: string) => ({
      ...{ kind: "bringIn", problem, isFile: true },
    })
    await menu.bringInFile(fileWith("Hello!"))
    expect(menu.view()).toEqual(wrong("notACode"))
    const others = createGame(innWorld, { seed: 1, players: ["ann"] })
    await menu.bringInFile(await fileOf(others))
    expect(menu.view()).toEqual(wrong("damaged"))
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("No", "QuotaExceededError")
    })
    await menu.bringInFile(await fileOf(alone))
    vi.restoreAllMocks()
    expect(menu.view()).toEqual(wrong("notKept"))
    // And no more of a file once it is a code
    await menu.bringIn("Hello!")
    expect(menu.view()).toEqual({ kind: "bringIn", problem: "notACode" })
  })

  it("asks before it takes the place of a game, as often as that changes", async () => {
    localStorage.setItem(ALONE, writeSave(later))
    const menu = openMenu()
    menu.enterSaveCode()
    await menu.bringInFile(await fileOf(alone))
    const asks = { kind: "takeOver", isFile: true }
    expect(menu.view()).toMatchObject({ ...asks, save: { state: later } })
    const latest = { ...alone, step: 1300 }
    localStorage.setItem(ALONE, writeSave(latest))
    menu.replaceSave()
    expect(menu.view()).toMatchObject({
      ...{ ...asks, save: { state: latest }, hasChanged: true },
    })
    menu.replaceSave()
    const save = { ok: true, state: alone }
    expect(menu.view()).toEqual({ kind: "main", save })
  })

  it("isn't brought in for who has gone elsewhere meanwhile", async () => {
    const menu = openMenu()
    menu.enterSaveCode()
    const reading = menu.bringInFile(await fileOf(alone))
    menu.goBack()
    await reading
    expect(menu.view()).toEqual({ kind: "main" })
    expect(localStorage).toHaveLength(0)
  })
})
