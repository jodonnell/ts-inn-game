import { expect, it } from "vitest"
import {
  LONGEST_SAVE,
  readSave,
  SAVE_VERSION,
  writeSave,
} from "@/src/save/format"
import { innWorld } from "@/src/sim/rooms"
import { neglectedGame } from "./neglected"
import { DAY, minutesOf } from "../sim/saturday"
import { busyMorning } from "../sim/busyMorning"

/** An id of a game, as it is made up for one. */
const G1 = "G".repeat(24)

const game = busyMorning(innWorld, { seed: 1, players: ["ann", "bob"] })

it("gives back the game that was saved", () => {
  expect(readSave(writeSave(game))).toStrictEqual({ ok: true, state: game })
})

it("is the state as it is, with the version of saves", () => {
  expect(JSON.parse(writeSave(game))).toStrictEqual({
    ...{ version: SAVE_VERSION, state: game },
  })
})

it("goes by the check that it is given, for a game that has more than the inn", () => {
  const more = { ...game, more: 1 }
  const text = writeSave(more)
  expect(readSave(text)).toEqual({ ok: false, problem: "damaged" })
  expect(readSave(text, (data) => data as typeof more)).toEqual({
    ...{ ok: true, state: more },
  })
  expect(readSave(text, () => null)).toMatchObject({ problem: "damaged" })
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

it("gives back a full inn that nobody cleans, as it was at any time", () => {
  let step = 0
  for (const state of neglectedGame(105)) {
    if (minutesOf(state) >= 2 * DAY) break
    step += 1
    if (step % 1500 !== 0) continue
    expect(readSave(writeSave(state))).toEqual({ ok: true, state })
  }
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
  ["a field missing", { state: { ...game, step: undefined } }],
  ["a field it doesn't know", { state: { ...game, weather: "rain" } }],
  ["a value out of range", { state: { ...game, step: -1 } }],
  [
    "a key held by nobody here",
    {
      state: {
        ...game,
        keys: { "room-3": { kind: "player", id: "eve" } },
      },
    },
  ],
  ["somebody nowhere", { state: { ...game, players: [{ id: "ann" }] } }],
  ...["guests", "mud", "webs", "luggage", "phone", "payments"].flatMap(
    (field) =>
      [undefined, null, 5, [null]].map((is): [string, object] => [
        `${field} that are ${JSON.stringify(is)}`,
        { state: { ...game, [field]: is } },
      ]),
  ),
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

it("refuses a save of any older version, as old saves don't open", () => {
  const older = Array.from({ length: SAVE_VERSION - 1 }, (_, at) => at + 1)
  expect(older).not.toHaveLength(0)
  for (const version of older) {
    expect(readSave(saveWith({ version }))).toEqual({
      ok: false,
      problem: "older",
    })
  }
})
