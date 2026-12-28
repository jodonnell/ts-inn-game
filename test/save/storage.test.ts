// @vitest-environment jsdom
import { afterEach, beforeEach, expect, it, vi } from "vitest"
import { writeSave } from "@/src/save/format"
import { createSaves } from "@/src/save/storage"
import { swapPlayers } from "@/src/save/swap"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

/** Ids of games, as they are made up for them. */
const G1 = "G".repeat(24)
const G2 = "H".repeat(24)

const gameAt = (step: number, players = ["p1"]): GameState => ({
  ...createGame(innWorld, { seed: 1, players }),
  step,
})

const KEY = "inn-game/save/alone"

beforeEach(() => localStorage.clear())
afterEach(() => void vi.restoreAllMocks())

it("has the game that was kept last, in the next window too", () => {
  const saves = createSaves("alone", ["p1"])
  expect(saves.read()).toBeNull()
  expect(saves.keep(gameAt(3))).toBe(true)
  expect(saves.keep(gameAt(5))).toBe(true)
  const there = createSaves("alone", ["p1"]).read()
  expect(there).toEqual({ ok: true, state: gameAt(5) })
  // However often it is saved, it takes no more room.
  expect(localStorage).toHaveLength(1)
})

it("keeps a game alone and one with a friend apart", () => {
  createSaves("alone", ["p1"]).keep(gameAt(3))
  const together = createSaves("together", ["p1", "p2"])
  expect(together.read()).toBeNull()
  together.keep(gameAt(9, ["p1", "p2"]))
  expect(createSaves("alone", ["p1"]).read()).toMatchObject({
    state: { step: 3 },
  })
  expect(together.read()).toMatchObject({ state: { step: 9 } })
})

it("can't go on with a game that has other players in it", () => {
  localStorage.setItem(KEY, writeSave(gameAt(3, ["ann"])))
  const damaged = { ok: false, problem: "damaged" }
  expect(createSaves("alone", ["p1"]).read()).toEqual(damaged)
  localStorage.setItem(KEY, writeSave(gameAt(3, ["p1", "p2"])))
  expect(createSaves("alone", ["p1"]).read()).toEqual(damaged)
})

it("tells whose game could be kept here", () => {
  const [alone, together] = [
    createSaves("alone", ["p1"]),
    createSaves("together", ["p1", "p2"]),
  ]
  const fits = (players: string[]) =>
    [alone, together].map((saves) => saves.fits(gameAt(3, players)))
  expect(fits(["p1"])).toEqual([true, false])
  expect(fits(["p1", "p2"])).toEqual([false, true])
  expect(fits(["ann"])).toEqual([false, false])
})

const NEWER = JSON.stringify({ version: 999, state: {} })

it("never saves over what can't be read, whoever wrote it", () => {
  const saves = createSaves("alone", ["p1"])
  for (const text of ["", "{", NEWER, "x".repeat(2 ** 20 + 1)]) {
    localStorage.setItem(KEY, text)
    expect(saves.keep(gameAt(3))).toBe(false)
    expect(localStorage.getItem(KEY)).toBe(text)
    // Reading it isn't yet a word on what may happen to it.
    expect(saves.read()).toMatchObject({ ok: false })
    expect(saves.keep(gameAt(3))).toBe(false)
  }
})

it("may save over it once told to, and puts it aside", () => {
  localStorage.setItem(KEY, NEWER)
  const saves = createSaves("alone", ["p1"])
  saves.read()
  saves.giveUp()
  // Not before there is a game to take its place
  expect(localStorage.getItem(KEY)).toBe(NEWER)
  expect(saves.keep(gameAt(3))).toBe(true)
  expect(saves.read()).toMatchObject({ ok: true, state: { step: 3 } })
  expect(localStorage.getItem(`${KEY}/unreadable`)).toBe(NEWER)

  // That was about this one, and not about any that comes later.
  localStorage.setItem(KEY, "{")
  expect(saves.keep(gameAt(4))).toBe(false)
})

it("doesn't save over what another window has saved since", () => {
  const [one, other] = [0, 1].map(() => createSaves("alone", ["p1"]))
  one.keep(gameAt(3))
  other.read()
  expect(other.keep(gameAt(5))).toBe(true)
  expect(one.keep(gameAt(4))).toBe(false)
  expect(other.read()).toMatchObject({ state: { step: 5 } })
  // Whoever reads it goes on from there.
  one.read()
  expect(one.keep(gameAt(6))).toBe(true)
  expect(other.keep(gameAt(7))).toBe(false)
  // What is gone is no other game.
  localStorage.clear()
  expect(other.keep(gameAt(7))).toBe(true)
})

it("tells when another window has saved", () => {
  const [one, other] = [0, 1].map(() => createSaves("alone", ["p1"]))
  expect(one.isTaken()).toBe(false)
  one.keep(gameAt(3))
  expect([one.isTaken(), other.isTaken()]).toEqual([false, true])
  one.read()
  localStorage.clear()
  expect(one.isTaken()).toBe(false)
  vi.spyOn(window, "localStorage", "get").mockImplementation(refuse)
  expect(one.isTaken()).toBe(false)
})

it("has the same game be this window's once it is kept here", () => {
  const [old, next] = [0, 1].map(() => createSaves("alone", ["p1"]))
  old.keep(gameAt(3))
  next.read()
  expect(next.keep(gameAt(3))).toBe(true)
  expect([old.isTaken(), next.isTaken()]).toEqual([true, false])
  expect(old.keep(gameAt(4))).toBe(false)
  expect(next.read()).toEqual({ ok: true, state: gameAt(3) })
})

it("says which game it has", () => {
  const saves = createSaves("alone", ["p1"])
  saves.keep(gameAt(3), G1)
  expect(saves.read()).toEqual({ ok: true, state: gameAt(3), game: G1 })
})

it("never goes back in a game that it read, and doesn't say that it is kept", () => {
  const saves = createSaves("alone", ["p1"])
  saves.keep(gameAt(9), G1)
  saves.read()
  expect(saves.keep(gameAt(8), G1)).toBe(false)
  expect(saves.read()).toMatchObject({ state: { step: 9 } })
  expect(saves.keep(gameAt(10), G1)).toBe(true)
  expect(saves.read()).toMatchObject({ state: { step: 10 } })
  // Another game is no older, however long it has gone on.
  saves.keep(gameAt(3), G2)
  expect(saves.read()).toMatchObject({ state: { step: 3 }, game: G2 })
})

it("goes along with a game whose steps begin at 0 again, but not back before that", () => {
  const saves = createSaves("alone", ["p1"])
  expect(saves.keep(gameAt(900), G1)).toBe(true)
  const anew = { ...gameAt(1), begunAnew: 1 }
  expect(saves.keep(anew, G1)).toBe(true)
  // As when a friend goes on with a copy from before
  saves.read()
  expect(saves.keep(gameAt(950), G1)).toBe(false)
  expect(saves.read()).toMatchObject({ state: { step: 1, begunAnew: 1 } })
})

it("goes back in the same game once told to, and only from there", () => {
  const saves = createSaves("alone", ["p1"])
  saves.keep(gameAt(9), G1)
  saves.read()
  saves.giveUp()
  expect(saves.read()).toMatchObject({ state: { step: 9 } })
  expect(saves.keep(gameAt(4), G1)).toBe(true)
  expect(saves.read()).toMatchObject({ state: { step: 4 } })
  saves.keep(gameAt(3), G1)
  expect(saves.read()).toMatchObject({ state: { step: 4 } })
  // It could be read, so it needn't be put aside.
  expect(localStorage).toHaveLength(1)
})

it("keeps the last good save rather than one it couldn't read again", () => {
  const saves = createSaves("alone", ["p1"])
  saves.keep(gameAt(3))
  expect(saves.keep({ ...gameAt(5), step: NaN })).toBe(false)
  expect(saves.keep(gameAt(5, ["ann"]))).toBe(false)
  expect(saves.read()).toMatchObject({ ok: true, state: { step: 3 } })
  // It isn't another window's doing.
  expect(saves.isTaken()).toBe(false)
})

it("takes a state that can't be made ready to be kept for one it can't keep", () => {
  const saves = createSaves("together", ["p1", "p2"])
  const alone = gameAt(3, ["p2"])
  expect(saves.keep(alone, G1, swapPlayers)).toBe(false)
  expect(saves.read()).toBeNull()
  const both = gameAt(3, ["p1", "p2"])
  expect(saves.keep(both, G1, swapPlayers)).toBe(true)
  expect(saves.read()).toMatchObject({ state: swapPlayers(both) })
})

const refuse = () => {
  throw new DOMException("No", "QuotaExceededError")
}

it("keeps nothing, and says so, where the browser doesn't let it", () => {
  vi.spyOn(window, "localStorage", "get").mockImplementation(refuse)
  const saves = createSaves("alone", ["p1"])
  expect(saves.keep(gameAt(3))).toBe(false)
  expect(saves.read()).toBeNull()
})

it("still has the game from before when the storage is full", () => {
  const saves = createSaves("alone", ["p1"])
  saves.keep(gameAt(3))
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse)
  expect(saves.keep(gameAt(5))).toBe(false)
  expect(saves.read()).toMatchObject({ state: { step: 3 } })
})

it("saves over what was given up even if that can't be put aside", () => {
  localStorage.setItem(KEY, NEWER)
  const saves = createSaves("alone", ["p1"])
  saves.read()
  saves.giveUp()
  const { setItem } = Storage.prototype
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(function (
    this: Storage,
    key: string,
    text: string,
  ) {
    if (key !== KEY) refuse()
    setItem.call(this, key, text)
  })
  expect(saves.keep(gameAt(3))).toBe(true)
  expect(saves.read()).toMatchObject({ state: { step: 3 } })
})

it("doesn't save over what it wasn't let look at", () => {
  localStorage.setItem(KEY, NEWER)
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse)
  expect(createSaves("alone", ["p1"]).keep(gameAt(3))).toBe(false)
  vi.restoreAllMocks()
  expect(localStorage.getItem(KEY)).toBe(NEWER)
})
