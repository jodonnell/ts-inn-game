import { describe, expect, it } from "vitest"
import {
  LONGEST_SAVE,
  readSave,
  SAVE_VERSION,
  writeSave,
} from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innPlan, innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { createGame, type GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Point } from "@/src/sim/world"
import { innMovedBy, innWith, movedInto } from "./movedInn"
import { playAlone, playTogether } from "./stories"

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

/**
 * Whether nobody stands in a doorway, where a read moves them now as if they
 * were stuck in the wall.
 */
const isClear = ({ players, guests }: GameState) =>
  [...players, ...guests].every(
    ({ place }) =>
      !isStuck(place, innWorld.rooms[roomAt(innWorld, place)], CONFIG),
  )

/** Two players in different rooms, a guest, and mud. */
const apart = playTogether().history.find(
  (state) =>
    state.mud.length > 0 &&
    isClear(state) &&
    new Set(state.players.map(({ place }) => roomAt(innWorld, place))).size ===
      2,
)!

/** A place as a room and the spot in it, from its top left corner. */
const inItsRoom = (place: Point, at: Point = place) => {
  const room = roomAt(innWorld, at)
  const corner = innWorld.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

it("says which version of saves it is, and where everybody is by their room", () => {
  const { state, ...saved } = JSON.parse(writeSave(apart)) as {
    state: unknown
  }
  expect(saved).toStrictEqual({ version: SAVE_VERSION })
  const placed = <T extends { place: Point }>(each: T) => ({
    ...each,
    place: inItsRoom(each.place),
  })
  expect(state).toStrictEqual({
    ...apart,
    players: apart.players.map(placed),
    guests: apart.guests.map(placed),
    // Mud is in the room its middle is in.
    mud: apart.mud.map((mud) => ({ ...mud, ...inItsRoom(mud, middleOf(mud)) })),
  } satisfies Record<keyof GameState, unknown>)
})

describe("a game read back into an inn whose rooms have all moved", () => {
  const moved = innMovedBy({ x: 1, y: 1 })
  const alone = playAlone().history.find(
    (state) => state.mud.length > 0 && isClear(state),
  )!

  it.each([
    ["alone", alone],
    ["together, in different rooms", apart],
  ])(
    "has everybody and all mud in the same spot of the same room, %s",
    (_, state) => {
      expect(readSave(writeSave(state), { world: moved })).toEqual({
        ok: true,
        state: movedInto(innWorld, moved, state),
      })
    },
  )
})

it("keeps mud in the room its middle is in, which may not be its corner's", () => {
  const door = innWorld.rooms.lobby.doors.find(
    ({ to }) => to.room === "hallway",
  )!
  const doorway = door.doorway!
  const { width, height } = CONFIG.mudPatch
  // Its corner just on the hallway's half of the doorway, its middle on the lobby's
  const mud = {
    ...{ id: "mud-1", width, height, work: 0 },
    x: doorway.x + doorway.width / 2 - 1,
    y: doorway.y + doorway.height / 2,
  }
  expect(roomAt(innWorld, mud)).toBe("hallway")
  expect(roomAt(innWorld, middleOf(mud))).toBe("lobby")
  const state = {
    ...game,
    doors: { ...game.doors, [door.id]: true },
    mud: [mud],
  }
  const at = innPlan.rooms.lobby.at
  const moved = innWith({ lobby: { ...at, y: at.y + 100 } })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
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
  [
    "somebody in a room this inn hasn't",
    {
      state: {
        ...(JSON.parse(writeSave(game)) as { state: object }).state,
        players: [{ id: "ann", place: { room: "cellar", x: 0, y: 0 } }],
      },
    },
  ],
  ...[null, "0", 0.5].map((x): [string, object] => [
    `somebody at ${JSON.stringify(x)} across their room`,
    {
      state: {
        ...(JSON.parse(writeSave(game)) as { state: object }).state,
        players: [{ id: "ann", place: { room: "lobby", x, y: x } }],
      },
    },
  ]),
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
/** The game as a save keeps it, with places by room. */
const { state: kept } = JSON.parse(writeSave(game)) as { state: object }
const { payments: _, ...first } = kept as typeof game
void _

it("brings a save of an older version up to date, a version at a time", () => {
  const read = (version: number, state: object) =>
    readSave(JSON.stringify({ version, state }), { upgrades })
  expect(read(1, first)).toEqual({ ok: true, state: game })
  expect(read(2, { ...first, money: [] })).toEqual({ ok: true, state: game })
  expect(read(3, kept)).toEqual({ ok: true, state: game })
  expect(read(4, kept)).toEqual({ ok: false, problem: "newer" })
})

it.each([
  ["an upgrade can't read", 2, first],
  ["is no record", 1, null],
  ["is wrong after its upgrades too", 1, { ...first, step: -1 }],
])("refuses an older save as damaged if its game %s", (_, version, state) => {
  const text = JSON.stringify({ version, state })
  expect(readSave(text, { upgrades })).toEqual({
    ok: false,
    problem: "damaged",
  })
})
