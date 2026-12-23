import { towelsOf } from "../sim/towelsOf"
import { describe, expect, it } from "vitest"
import {
  LONGEST_SAVE,
  readSave,
  SAVE_VERSION,
  writeSave,
} from "@/src/save/format"
import { CONFIG } from "@/src/sim/config"
import { innPlan, innWorld } from "@/src/sim/rooms"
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

/** Two players in different rooms, a guest, and mud. */
const apart = playTogether().history.find(
  (state) =>
    state.mud.length > 0 &&
    new Set(state.players.map(({ place }) => roomAt(innWorld, place))).size ===
      2,
)!

/** Something that lay on a floor at first, as the world has it. */
const thingOf = (id: string) =>
  Object.values(innWorld.rooms)
    .flatMap(({ litter }) => litter)
    .find((thing) => thing.id === id)!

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
  // Of what there is none of, it says nothing.
  const { bags: _, towels: __, cups: ___, ...there } = apart
  void [_, __, ___]
  /** Without what is as it mostly is, which it says nothing of either. */
  const butUsual = (each: object, usual: Readonly<Record<string, unknown>>) =>
    Object.fromEntries(
      Object.entries(each).filter(
        ([field, value]) => !(field in usual) || usual[field] !== value,
      ),
    )
  const usualGuest = {
    ...{ asked: false, moved: false, wrong: null, looked: 0 },
    ...{ wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
  }
  expect(state).toStrictEqual({
    ...there,
    players: apart.players.map(placed),
    guests: apart.guests.map(({ tired, restless, craving, ...guest }) => ({
      ...butUsual(placed(guest), usualGuest),
      // All meters are in one row.
      meters: [
        ...[tired.level, tired.at, tired.rises, tired.falls],
        ...[restless.level, restless.at, restless.rises],
        ...(craving ? [craving.level, craving.at, craving.rises] : []),
      ],
    })),
    // Mud is in the room its middle is in, and so is what lies on a floor.
    mud: apart.mud.map((mud) => ({
      ...butUsual(mud, { ...CONFIG.mudPatch, work: 0 }),
      ...inItsRoom(mud, middleOf(mud)),
    })),
    doors: Object.fromEntries(
      Object.entries(apart.doors).filter(([, isOpen]) => isOpen),
    ),
    bins: Object.fromEntries(
      Object.entries(apart.bins).filter(([, count]) => count > 0),
    ),
    fixtures: Object.fromEntries(
      Object.entries(apart.fixtures).map(([id, each]) => [
        id,
        butUsual(each, { work: 0 }),
      ]),
    ),
    fire: butUsual(apart.fire, { work: 0 }),
    // What isn't there is put away.
    litter: Object.fromEntries(
      Object.entries(apart.litter)
        .filter(([, { kind }]) => kind !== "putAway")
        .map(([id, at]) => {
          if (at.kind !== "floor") return [id, at]
          const { width, height } = thingOf(id)
          // By its room it lies on a floor.
          const { kind: _, ...lying } = at
          void _
          return [
            id,
            {
              ...lying,
              ...inItsRoom(at, middleOf({ ...at, width, height })),
            },
          ]
        }),
    ),
  } satisfies Record<keyof typeof there, unknown>)
})

it("keeps what is carried, and what was put down in another room, where it is", () => {
  const { width, height } = thingOf("pillow-1")
  const hallway = middleOf(innWorld.rooms.hallway.floors[0])
  const moved = innMovedBy({ x: 1, y: 2 })
  for (const pillow of [
    {
      kind: "floor",
      x: hallway.x - Math.floor(width / 2),
      y: hallway.y - Math.floor(height / 2),
    },
    { kind: "carried", by: "bob" },
  ] as const) {
    const state = { ...game, litter: { ...game.litter, "pillow-1": pillow } }
    expect(readSave(writeSave(state), { world: moved })).toEqual({
      ok: true,
      state: movedInto(innWorld, moved, state),
    })
  }
})

it("keeps nothing of what is put away, which it is again", () => {
  const { litter } = game
  const away = Object.fromEntries(
    Object.keys(litter).map((id) => [id, { kind: "putAway" }] as const),
  )
  const state = { ...game, litter: away }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.litter).toEqual({})
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})

it("leaves out what is as usual, and has it again", () => {
  type Saved = Readonly<{ state: Readonly<Record<string, unknown>> }>
  const { state } = JSON.parse(writeSave(game)) as Saved
  const [walkIn, sleeper] = state.guests as Record<string, unknown>[]
  const usual = ["asked", "moved", "wrong", "looked", "unanswered"]
  for (const field of usual) expect(sleeper).not.toHaveProperty(field)
  for (const field of ["wet", "sinceMud", "waited"])
    expect(sleeper).not.toHaveProperty(field)
  // But what isn't usual is there, also if it is nothing.
  expect(walkIn).toMatchObject({ wet: true, waited: null })
  expect(state.doors).toEqual({})
  for (const patch of state.mud as object[])
    expect(patch).not.toHaveProperty("width")
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })

  const [door] = Object.keys(game.doors)
  const other: GameState = {
    ...{ ...game, doors: { ...game.doors, [door]: true } },
    mud: game.mud.map((patch) => ({ ...patch, work: 1 })),
    guests: game.guests.map((guest) => ({
      ...{ ...guest, asked: true, moved: true, looked: 3 },
      ...{ sinceMud: 5, unanswered: 7, waited: 9 },
    })),
  }
  expect(readSave(writeSave(other))).toEqual({ ok: true, state: other })
})

it("says nothing of bags and towels while there are none about", () => {
  const { state: saved } = JSON.parse(writeSave(game)) as { state: object }
  expect(saved).not.toHaveProperty("bags")
  expect(saved).not.toHaveProperty("towels")
  expect(readSave(writeSave(game))).toEqual({ ok: true, state: game })
})

it("keeps a towel from the closet as it keeps a bag", () => {
  const { width, height } = CONFIG.towel.size
  // Over the edge of the room, which its middle is in
  const { x, y } = innWorld.rooms.hallway.floors[0]
  const lying = { kind: "floor", x: x - width / 2 + 1, y } as const
  const towels = { ...towelsOf("ann", "bob"), "towel-1": lying }
  const state = { ...game, towels }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: GameState
  }
  expect(saved.towels["towel-1"]).toEqual(
    inItsRoom(lying, middleOf({ ...lying, width, height })),
  )
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

it("keeps a bag in the same spot of the room it lies in, or in the same hands", () => {
  const { width, height } = CONFIG.bagSize
  const hallway = middleOf(innWorld.rooms.hallway.floors[0])
  const lying = {
    kind: "floor",
    x: hallway.x - Math.floor(width / 2),
    y: hallway.y - Math.floor(height / 2),
  } as const
  const bags = {
    "bag-room-1-40": lying,
    "bag-room-3-9": { kind: "carried", by: "bob" },
  } as const
  const state = { ...game, step: 90, bags }
  const { state: saved } = JSON.parse(writeSave(state)) as {
    state: GameState
  }
  expect(saved.bags["bag-room-1-40"]).toEqual(
    inItsRoom(lying, middleOf({ ...lying, width, height })),
  )
  const moved = innMovedBy({ x: 1, y: 2 })
  expect(readSave(writeSave(state), { world: moved })).toEqual({
    ok: true,
    state: movedInto(innWorld, moved, state),
  })
})

describe("a game read back into an inn whose rooms have all moved", () => {
  const moved = innMovedBy({ x: 1, y: 1 })
  const alone = playAlone().history.find((state) => state.mud.length > 0)!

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

it.each([
  // The last before things were carried
  5,
  // The last before bins
  6,
  // The last before bags
  7,
  // The last before the street
  8,
  // The last before the towel rails
  9,
  // The last before talking on the move
  10,
  // The last before the supply closet
  11,
  // The last before Room 3
  12,
  // The last before Rooms 4 and 5
  13,
  // The last before guests waited for their turn to talk
  14,
  // The last before the coffee machine
  15,
  // The last before the rooms were numbered from the lobby
  16,
  // The last before guests lost their patience
  17,
  // The last before people slept in the rooms as a game starts
  18,
  // The last before guests went to bed
  19,
  // The last before guests had a day to check out
  20,
  // The last before noise woke guests
  21,
  // The last before guest rooms had a desk
  22,
  // The last before guests woke in the morning
  23,
  // The last before they got up
  24,
  // The last before a room leaked
  25,
  // The last before guests checked out
  26,
  // The last before guests went out for a while
  27,
  // The last before guests said how they feel in passing
  28,
  // The last before guests called on the phone
  29,
  // The last before players brought towels
  30,
  // The last before mud was quick to mop up
  31,
  // The last before players said something kind
  32,
  // The last before guests were angry at who walks in on them
  33,
  // The last before the rooms of guests who are out were made up
  34,
  // The last before mud was seldom left in the hallway
  35,
  // The last before towels from the closet could be put down
  36,
  // The last before the report told of bins
  37,
  // The last before guests got tired
  39,
  // The last before who comes home from a party sang
  41,
  // The last before guests sat in the lobby
  42,
  // The last before some worked there
  43,
  // The last before they fetched coffee
  44,
  // The last before they wanted to get out of their room
  45,
  // The last in which guests only called for a towel
  46,
  // The last before they asked for coffee
  47,
  // The last in which each called once a day
  48,
  // The last in which the fire never burned down
  49,
  // The last in which guests left no cups
  50,
  // The last with a report on the morning
  51,
  // Only ever on a branch
  52,
])("refuses a save of version %i", (version) => {
  expect(SAVE_VERSION).toBe(53)
  expect(readSave(saveWith({ version }))).toEqual({
    ok: false,
    problem: "older",
  })
})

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
        keys: { ...game.keys, "room-3": { kind: "player", id: "eve" } },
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
  ...[undefined, [], [0, 0, 60, 170], ["0", 0, 60, 170, 0, 0, 200]].map(
    (meters): [string, object] => {
      const { state } = JSON.parse(writeSave(game)) as {
        state: { guests: readonly object[] }
      }
      const guests = state.guests.map((guest) => ({ ...guest, meters }))
      return [
        `guests whose meters are ${JSON.stringify(meters)}`,
        { state: { ...state, guests } },
      ]
    },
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

it("says nothing of the bins that are empty, and has them all the same", () => {
  const rooms = Object.keys(
    createGame(innWorld, { seed: 1, players: ["ann"] }).bins,
  )
  const [full, ...others] = rooms
  const game = createGame(innWorld, { seed: 1, players: ["ann"] })
  const bins = {
    ...Object.fromEntries(others.map((room) => [room, 0])),
    [full]: 2,
  }
  const text = writeSave({ ...game, bins })
  expect(JSON.parse(text).state.bins).toEqual({ [full]: 2 })
  const read = readSave(text)
  expect(read.ok && read.state.bins).toEqual(bins)
})

it("says nothing of work that nobody has begun, and has none again", () => {
  const { fixtures } = game
  const [begun, ...others] = Object.keys(fixtures)
  const state: GameState = {
    ...game,
    fixtures: {
      ...Object.fromEntries(others.map((id) => [id, { done: true, work: 0 }])),
      [begun]: { done: false, work: 3 },
    },
  }
  const saved = JSON.parse(writeSave(state)) as { state: GameState }
  expect(saved.state.fixtures[begun]).toEqual({ done: false, work: 3 })
  expect(saved.state.fixtures[others[0]]).toEqual({ done: true })
  expect(saved.state.fire).toEqual({ fed: state.fire.fed })
  expect(readSave(writeSave(state))).toEqual({ ok: true, state })
})
