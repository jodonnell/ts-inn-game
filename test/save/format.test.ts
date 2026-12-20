import { expect, it } from "vitest"
import {
  LONGEST_SAVE,
  readSave,
  SAVE_VERSION,
  writeSave,
} from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { createGame } from "@/src/sim/state"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

const game = createGame(innWorld, { seed: 1, players: ["ann", "bob"] })

it("gives back the game that was saved", () => {
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })
})

it.each(["", "a save", '{ "state": ', null, 5])(
  "takes %o for no save, as it isn't JSON text",
  (text) => expect(readSave(text)).toEqual({ ok: false, problem: "notASave" }),
)

/** A save as it would be with something else in it. */
const saveWith = (change: object) => {
  const saved = JSON.parse(writeSave(game)) as object
  return JSON.stringify({ ...saved, ...change })
}

it("says which version of saves it is", () => {
  const saved: unknown = JSON.parse(writeSave(game))
  expect(saved).toStrictEqual({ version: SAVE_VERSION, state: game })
})

it("gives back which game it is, if it says so in a text that can be one", () => {
  const text = writeSave(game, { game: G1 })
  expect(readSave(text)).toStrictEqual({ ok: true, state: game, game: G1 })
  expect(readSave(writeSave(game))).toStrictEqual({ ok: true, state: game })
  for (const other of [5, "", null, "x".repeat(65), [G1], "G1", "g".repeat(24)])
    expect(readSave(saveWith({ game: other }))).toStrictEqual({
      ...{ ok: true, state: game },
    })
})

it.each([
  ["nothing", "null"],
  ["a number", "5"],
  ["a text", '"version"'],
  ["a list", "[]"],
  ["an empty record", "{}"],
  ["a game by itself", JSON.stringify(game)],
  ["a save without a version", saveWith({ version: undefined })],
  ["a version that is text", saveWith({ version: "1" })],
  ["a version before the first", saveWith({ version: 0 })],
  ["half a version", saveWith({ version: 1.5 })],
])("takes other JSON for no save: %s", (_, text) =>
  expect(readSave(text)).toEqual({ ok: false, problem: "notASave" }),
)

it("leaves a save of a newer version of the game alone", () => {
  const text = saveWith({ version: SAVE_VERSION + 1 })
  expect(readSave(text)).toEqual({ ok: false, problem: "newer" })
})

it.each<[string, object]>([
  ["no game", { state: undefined }],
  ["a game that is nothing", { state: null }],
  ["a field missing", { state: { ...game, keys: undefined } }],
  ["a field it doesn't know", { state: { ...game, weather: "rain" } }],
  ["a value out of range", { state: { ...game, step: -1 } }],
  [
    "a key held by nobody here",
    {
      state: {
        ...game,
        keys: { ...game.keys, "room-1": { kind: "player", id: "eve" } },
      },
    },
  ],
])("refuses a save with %s as damaged", (_, change) =>
  expect(readSave(saveWith(change))).toEqual({ ok: false, problem: "damaged" }),
)

it("doesn't even look at a text that is longer than any save", () => {
  // Spaces at the end of JSON mean nothing.
  const longest = writeSave(game).padEnd(LONGEST_SAVE)
  expect(readSave(longest)).toEqual({ ok: true, state: game })
  const tooLong = { ok: false, problem: "tooLong" }
  expect(readSave(`${longest} `)).toEqual(tooLong)
})

/*
 * Two changes to saves, made up. `money` came with version 2, and was renamed
 * to `payments` in version 3.
 */
const upgrades = [
  (state: object) => ({ ...state, money: [] }),
  ({ money, ...state }: { money?: unknown }) => {
    if (!money) throw new Error("No money")
    return { ...state, payments: money }
  },
]
const { payments: _, ...first } = game
void _

it("brings a save of an older version up to date, a version at a time", () => {
  const read = (version: number, state: object) =>
    readSave(JSON.stringify({ version, state }), upgrades)
  expect(read(1, first)).toEqual({ ok: true, state: game })
  expect(read(2, { ...first, money: [] })).toEqual({ ok: true, state: game })
  expect(read(3, game)).toEqual({ ok: true, state: game })
  expect(read(4, game)).toEqual({ ok: false, problem: "newer" })
})

it.each([
  ["an upgrade can't read", 2, first],
  ["is no record", 1, null],
  ["is wrong after its upgrades too", 1, { ...first, step: -1 }],
])("refuses an older save as damaged if its game %s", (_, version, state) => {
  const text = JSON.stringify({ version, state })
  expect(readSave(text, upgrades)).toEqual({ ok: false, problem: "damaged" })
})
