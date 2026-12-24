import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { quietInn as innWorld } from "../quietInn"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import {
  box,
  findRoom,
  middleOf,
  type Fixture,
  type InnDoor,
  type Litter,
  type Place,
  type World,
} from "@/src/sim/world"
import { areasOf } from "./areas"
import { deepFreeze } from "./frozen"
import { inRoom } from "../places"
import { dusted } from "../dusted"
import { NO_SCENERY } from "@/src/sim/buildWorld"

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  ...dusted(world),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  mud: [],
})

/** What interact would do for each player, by id. */
const answersIn = (world: World, state: GameState, config = CONFIG) => {
  deepFreeze([world, state, config])
  const answers = Object.fromEntries(
    state.players.map((player) => [
      player.id,
      interactionsOf(world, state, player, config),
    ]),
  )
  expect(JSON.parse(JSON.stringify(answers))).toStrictEqual(answers)
  return answers
}

const door: InnDoor = {
  ...box(20000, 20000, 6400, 3200),
  to: { room: "den", marker: "middle" },
  id: "den/hall",
}
/** What a tap on the door does, as it starts closed. */
const openDoor = { kind: "door", door: "den/hall", opens: true }

const bed: Fixture = {
  ...box(20000, 28000, 6400, 3200),
  id: "bed",
  type: "bed",
  startsDone: false,
  workSteps: 80,
}
/** The bed as a job that nobody has started on. */
const bedJob = { ...bed, work: 0 }

/** A spot in the den, from its top left corner. */
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })

/** Where the den is in the inn: to the right of the hall, with a gap. */
const DEN_X = 100000

/** A hall and a den of the same size, with these fixtures in each. */
const worldWith = (
  hall: readonly Fixture[],
  den: readonly Fixture[] = [],
): World => {
  const room = {
    y: 0,
    width: 60000,
    height: 60000,
    walls: [],
    furniture: [],
    floors: [],
    windows: [],
    lamps: [],
    scenery: NO_SCENERY,
    markers: {},
    litter: [],
  }
  return {
    rooms: {
      hall: { ...room, x: 0, doors: [door], fixtures: hall },
      den: {
        ...room,
        x: DEN_X,
        markers: { middle: inDen(5000, 5000) },
        doors: [],
        fixtures: den,
      },
    },
    playerStarts: [inDen(5000, 5000)],
    desk: inDen(5000, 5000),
    seats: [],
    guestRooms: {},
  }
}

const inHall = (x: number, y: number): Place => ({ x, y })

// The door's bottom edge is at 23200 and the bed's top edge at 28000.
const nearBoth = inHall(23000, 25600)
const nearDoor = inHall(23000, 24000)
const nearNothing = inHall(5000, 5000)
/** The same spot as near both, but in the den. */
const inDenNearBoth = inDen(nearBoth.x, nearBoth.y)

describe("what a tap would do", () => {
  it("is to open the door in reach, or nothing", () => {
    const world = worldWith([])
    const state = gameOf(world, { ann: nearDoor, bob: nearNothing })
    expect(answersIn(world, state)).toEqual({
      ann: { tap: openDoor, hold: null },
      bob: { tap: null, hold: null },
    })
  })
})

/** The hall with a bed, and these things on its floor. */
const littered = (...litter: Litter[]): World => {
  const world = worldWith([bed])
  const { hall, den } = world.rooms
  return { ...world, rooms: { den, hall: { ...hall, litter } } }
}
/** What a tap would do for one player alone, here. */
const tapAt = (place: Place, world: World, change: Partial<GameState> = {}) => {
  const state = { ...gameOf(world, { ann: place }), ...change }
  return answersIn(world, state).ann.tap
}

describe("what a tap would do beside things on the floor", () => {
  const cup = {
    ...box(22000, 25000, 800, 800),
    id: "cup",
    kind: "tray",
  } as const
  const lid = { ...cup, ...box(23600, 25000, 800, 800), id: "lid" }
  const pickUp = (id: string) => ({ kind: "pickUp", id })

  it("is to pick up the nearest one in reach that still lies there", () => {
    const world = littered(cup, lid)
    expect(tapAt(inHall(22000, 28000), world)).toEqual(pickUp("cup"))
    expect(tapAt(inHall(24000, 28000), world)).toEqual(pickUp("lid"))
    const lying = gameOf(world, {}).litter
    const litter = { ...lying, lid: { kind: "putAway" } } as const
    expect(tapAt(inHall(24000, 28000), world, { litter })).toEqual(
      pickUp("cup"),
    )
    // Its bottom edge is at 25800 and reach is 3200.
    expect(tapAt(inHall(22400, 29001), world)).toBeNull()
    expect(tapAt(inDenNearBoth, world)).toBeNull()
  })

  /*
   * It is gone after one press, so it never hides anything for long. The others
   * stay, and would hide it for good.
   */
  it("is to pick it up before anything else, also with a key in hand", () => {
    const at = inHall(22400, 25800)
    const world: World = {
      ...littered(cup),
      guestRooms: {
        den: {
          ...{ hallwayEntrance: at, interiorEntrance: at },
          ...{ guestDestination: at },
          keySlot: { ...box(22000, 26000, 800, 800), room: "hall", label: "1" },
        },
      },
    }
    const [waiting] = createGame(innWorld, { seed: 1, players: [] }).guests
    const guests = [{ ...waiting, place: at }]
    const inHand = { den: { kind: "player", id: "ann" } } as const
    for (const keys of [{ den: "rack" } as const, inHand]) {
      expect(tapAt(at, world, { keys, guests })).toEqual(pickUp("cup"))
    }
    const gone = { litter: { cup: { kind: "putAway" } } } as const
    expect(tapAt(at, world, { ...gone, keys: inHand, guests })).toEqual({
      ...{ kind: "returnKey", room: "den" },
    })
    expect(tapAt(at, { ...world, guestRooms: {} }, { guests })).toEqual(
      pickUp("cup"),
    )
    expect(tapAt(at, { ...world, guestRooms: {} }, gone)).toMatchObject({
      kind: "door",
    })
  })
})

describe("what a tap would do with something in hand", () => {
  const pillow: Litter = {
    ...box(5000, 9000, 800, 800),
    ...{ id: "pillow", kind: "pillow" },
  }
  const world = littered(pillow)
  const inHand = { litter: { pillow: { kind: "carried", by: "ann" } } } as const
  const putDown = { kind: "putDown", id: "pillow", thing: "pillow" }

  it("is to put it back on the bed of its room, ahead of the door", () => {
    expect(tapAt(nearBoth, world, inHand)).toEqual({
      ...{ kind: "putBack", id: "pillow", thing: "pillow", bed: "bed" },
    })
    expect(tapAt(nearDoor, world, inHand)).toEqual(openDoor)
  })

  it("is to put it down where there is nothing else, also in another room", () => {
    expect(tapAt(nearNothing, world, inHand)).toEqual(putDown)
    expect(tapAt(inDenNearBoth, world, inHand)).toEqual(putDown)
  })

  it("is never to pick up anything else", () => {
    const tray: Litter = { ...pillow, id: "tray", kind: "tray" }
    const both = littered(pillow, tray)
    const lying = gameOf(both, {}).litter
    const state = { litter: { ...lying, ...inHand.litter } }
    expect(tapAt(middleOf(tray), both, state)).toEqual(putDown)
    expect(tapAt(middleOf(tray), both)).toEqual({
      kind: "pickUp",
      id: "pillow",
    })
  })
})

describe("what a tap would do at an open door out of ordinary reach", () => {
  /** Too far below the door to open it, and near enough to close it. */
  const below = inHall(23000, door.y + door.height + CONFIG.closeReach)
  const open = { doors: { [door.id]: true } }
  const closeDoor = { ...openDoor, opens: false }
  /** As far from the door as that, and as near to it as a hand reaches. */
  const byBed: Fixture = {
    ...bed,
    ...{ y: below.y + CONFIG.reach, id: "by-bed" },
  }
  const answerAt = (world: World, change: Partial<GameState> = {}) =>
    answersIn(world, { ...gameOf(world, { ann: below }), ...open, ...change })
      .ann

  it("is to close it, also with something in hand", () => {
    expect(answerAt(worldWith([]))).toMatchObject({ tap: closeDoor })
    const pillow: Litter = {
      ...box(5000, 9000, 800, 800),
      ...{ id: "pillow", kind: "pillow" },
    }
    const world = littered(pillow)
    const litter = { pillow: { kind: "carried", by: "ann" } } as const
    const fixtures = { bed: { done: true, work: 0 } }
    const inHand = { litter, fixtures }
    // The bed of the hall is in reach there, where the pillow goes.
    expect(answerAt(world, inHand).tap).toMatchObject({ kind: "putBack" })
    const { hall, den } = world.rooms
    const noBed = { ...world, rooms: { den, hall: { ...hall, fixtures: [] } } }
    expect(answerAt(noBed, { litter }).tap).toMatchObject(closeDoor)
  })

  it("is nothing beside a job, which holding works on at once", () => {
    const world = worldWith([byBed])
    expect(answerAt(world)).toEqual({ tap: null, hold: { ...byBed, work: 0 } })
    const fixtures = { [byBed.id]: { done: true, work: 0 } }
    expect(answerAt(world, { fixtures })).toMatchObject({
      ...{ tap: closeDoor, hold: null },
    })
  })

  it("is to say something kind to a guest beside them", () => {
    const [someone] = createGame(innWorld, { seed: 1, players: [] }).guests
    const leaving = { ...someone, place: below, plan: "leave" as const }
    expect(answerAt(worldWith([]), { guests: [leaving] })).toEqual({
      ...{ tap: { kind: "greet", guest: leaving.id }, hold: null },
    })
  })
})

describe("what a hold would do", () => {
  it("is to work on the fixture in reach, without hiding the door", () => {
    const world = worldWith([bed])
    const state = gameOf(world, { ann: nearBoth, bob: nearDoor })
    expect(answersIn(world, state)).toEqual({
      ann: { tap: openDoor, hold: bedJob },
      bob: { tap: openDoor, hold: null },
    })
  })

  it("leaves out fixtures that are done, however near", () => {
    const made = { ...bed, ...box(20000, 25700, 6400, 100), id: "made" }
    const world = worldWith([{ ...made, startsDone: true }, bed])
    const state = gameOf(world, { ann: nearBoth })
    const { ann } = answersIn(world, state)
    expect(ann.hold).toEqual(bedJob)
  })

  it("tells how much of the work has been done", () => {
    const world = worldWith([bed])
    const game = gameOf(world, { ann: nearBoth })
    const state = { ...game, fixtures: { bed: { done: false, work: 30 } } }
    expect(answersIn(world, state).ann.hold).toEqual({ ...bed, work: 30 })
  })

  it("goes by the state of the fixtures, not by how they started", () => {
    const world = worldWith([bed])
    const game = gameOf(world, { ann: nearBoth })
    const state = { ...game, fixtures: { bed: { done: true, work: 0 } } }
    expect(answersIn(world, state).ann.hold).toBeNull()
  })
})

describe("the fixture a hold would pick", () => {
  // The top edge is at 28000 and reach is 3200.
  it.each([
    ["as far as reach goes", 24800, bedJob],
    ["one unit further", 24799, null],
  ])("counts from %s", (_, y, hold) => {
    const world = worldWith([bed])
    const state = gameOf(world, { ann: inHall(23000, y) })
    expect(answersIn(world, state).ann.hold).toEqual(hold)
  })

  it("has the reach in the config", () => {
    const world = worldWith([bed])
    const state = gameOf(world, { ann: inHall(23000, 27900) })
    const holdWith = (reach: number) =>
      answersIn(world, state, { ...CONFIG, reach }).ann.hold
    expect(holdWith(100)).toEqual(bedJob)
    expect(holdWith(99)).toBeNull()
  })

  // Centres at 41000 and 44001, so half way is 42500.5.
  const left = { ...bed, ...box(40000, 30000, 2000, 2000), id: "left" }
  const right = { ...bed, ...box(43001, 30000, 2000, 2000), id: "right" }

  it.each([
    ["the nearer", [left, right], 42500, "left"],
    ["the nearer", [left, right], 42501, "right"],
    ["the nearer", [right, left], 42500, "left"],
    ["the nearer", [right, left], 42501, "right"],
  ])("is %s of two: %#", (_, fixtures, x, id) => {
    const world = worldWith(fixtures)
    const state = gameOf(world, { ann: inHall(x, 31000) })
    expect(answersIn(world, state).ann.hold?.id).toBe(id)
  })

  // The wide one ends at 26401, with its centre at 23200.5. The small one
  // starts at 28000, with its centre at 28500. Half way is 25850.25.
  const wide = { ...bed, ...box(20000, 30000, 6401, 2000), id: "wide" }
  const small = { ...bed, ...box(28000, 30000, 1000, 2000), id: "small" }

  it.each([
    ["the nearer centre, not the nearer edge", 26000, "small"],
    ["the nearer centre by half a unit", 25850, "wide"],
  ])("has %s", (_, x, id) => {
    const world = worldWith([small, wide])
    const state = gameOf(world, { ann: inHall(x, 31000) })
    expect(answersIn(world, state).ann.hold?.id).toBe(id)
  })

  const upper = { ...bed, ...box(40000, 30000, 2000, 2000), id: "upper" }
  const lower = { ...bed, ...box(40000, 34000, 2000, 2000), id: "lower" }

  it.each([
    [[upper, lower], 32999, "upper"],
    [[upper, lower], 33001, "lower"],
    [[lower, upper], 32999, "upper"],
    [[lower, upper], 33001, "lower"],
  ])("is the nearer of one above the other: %#", (fixtures, y, id) => {
    const world = worldWith(fixtures)
    const state = gameOf(world, { ann: inHall(41000, y) })
    expect(answersIn(world, state).ann.hold?.id).toBe(id)
  })

  it("is the first listed of two as near", () => {
    const even = { ...right, x: 43000 }
    const pick = (fixtures: Fixture[]) => {
      const world = worldWith(fixtures)
      const state = gameOf(world, { ann: inHall(42500, 31000) })
      return answersIn(world, state).ann.hold?.id
    }
    expect(pick([left, even])).toBe("left")
    expect(pick([even, left])).toBe("right")
  })

  it("is in the player's own room, for each of two players", () => {
    const denBed = { ...bed, x: DEN_X + bed.x, id: "den-bed" }
    const places = { ann: nearBoth, bob: inDenNearBoth }
    const both = worldWith([bed], [denBed])
    expect(answersIn(both, gameOf(both, places))).toEqual({
      ann: { tap: openDoor, hold: bedJob },
      bob: { tap: null, hold: { ...denBed, work: 0 } },
    })
    const onlyHall = worldWith([bed])
    expect(answersIn(onlyHall, gameOf(onlyHall, places)).bob).toEqual({
      tap: null,
      hold: null,
    })
  })
})

describe("mud a hold would pick", () => {
  const mud: Mud = {
    ...inHall(22000, 26000),
    width: 2400,
    height: 1200,
    id: "mud",
    work: 3,
  }
  const answer = {
    ...box(22000, 26000, 2400, 1200),
    id: "mud",
    type: "mud",
    workSteps: CONFIG.mudWorkSteps,
    work: 3,
  }
  const muddy = (world: World, places: Record<string, Place>, ...all: Mud[]) =>
    answersIn(world, { ...gameOf(world, places), mud: all })

  it("is in the player's own room, without hiding the door", () => {
    const places = { ann: nearBoth, bob: inDenNearBoth }
    expect(muddy(worldWith([]), places, mud)).toEqual({
      ann: { tap: openDoor, hold: answer },
      bob: { tap: null, hold: null },
    })
  })

  it("is chosen among fixtures by the nearest centre", () => {
    const world = worldWith([bed])
    const holdAt = (y: number) =>
      muddy(world, { ann: inHall(23200, y) }, mud).ann.hold?.id
    // The centres are at 26600 and 29600, so half way is 28100.
    expect(holdAt(28099)).toBe("mud")
    expect(holdAt(28101)).toBe("bed")
  })

  it("comes after a fixture as near, and then goes by the oldest", () => {
    const places = { ann: inHall(23200, 28100) }
    const newer = { ...mud, id: "newer" }
    const hold = (world: World) => muddy(world, places, mud, newer).ann.hold?.id
    expect(hold(worldWith([bed]))).toBe("bed")
    expect(hold(worldWith([]))).toBe("mud")
  })
})

describe("the answers when the inn opens", () => {
  const markerPlace = (room: string, marker: string): Place =>
    innWorld.rooms[room].markers[marker]

  it.each<[string, Place, string | null, string | null]>([
    ["the first start", innWorld.playerStarts[0], null, null],
    ["the second start", innWorld.playerStarts[1], null, null],
    ["room 3's door", markerPlace("hallway", "room-3-door"), "room-3", null],
    ["room 1's door", markerPlace("hallway", "room-1-door"), "room-1", null],
    [
      "the manager's door",
      inRoom("lobby", { x: 3 * 3200, y: 4.6 * 3200 }),
      ...(["manager-room", null] as const),
    ],
    [
      // Out of it, behind the desk, E is only for guests.
      "the spot before the manager's door",
      markerPlace("lobby", "manager-room-door"),
      null,
      null,
    ],
    [
      "inside the manager's room",
      markerPlace("manager-room", "entrance"),
      ...(["lobby", null] as const),
    ],
    [
      "the lobby's door",
      markerPlace("hallway", "lobby-door"),
      ...(["lobby", null] as const),
    ],
    [
      "the hallway's door",
      markerPlace("lobby", "hallway-door"),
      ...(["hallway", null] as const),
    ],
    [
      "the front door",
      inRoom("lobby", { x: 12 * 3200, y: 5 * 3200 }),
      ...(["street", null] as const),
    ],
    [
      "the front door, from the street",
      markerPlace("street", "front-door"),
      ...(["lobby", null] as const),
    ],
    [
      "the manager's bed",
      inRoom("manager-room", { x: 8000, y: 18400 }),
      null,
      null,
    ],
    ["inside room 3", markerPlace("room-3", "entrance"), "hallway", null],
    ["inside room 1", markerPlace("room-1", "entrance"), "hallway", null],
    ["bed 3", inRoom("room-3", { x: 44800, y: 30400 }), null, null],
    [
      "bed 1, which is unmade, with a pillow beside it",
      inRoom("room-1", { x: 41000, y: 30400 }),
      ...(["pillow-1", "bed-1"] as const),
    ],
  ])("at %s", (_, place, tapping, fixture) => {
    const { tap, hold } = answersIn(
      innWorld,
      gameOf(innWorld, { ann: place }),
    ).ann
    const doors = innWorld.rooms[findRoom(innWorld, place)!].doors
    const tapped =
      tap?.kind === "door"
        ? doors.find(({ id }) => id === tap.door)!.to.room
        : tap?.kind === "pickUp"
          ? tap.id
          : tap
    expect([tapped, hold?.id ?? null]).toEqual([tapping, fixture])
  })
})

it("works on the unmade bed from all around it in room 1", () => {
  const held = areasOf(innWorld.rooms["room-1"], (x, y) => {
    const place = inRoom("room-1", { x, y })
    // Its right and bottom edges are in no room.
    if (findRoom(innWorld, place) !== "room-1") return null
    const state = gameOf(innWorld, { ann: place })
    return answersIn(innWorld, state).ann.hold?.id ?? null
  })
  expect(held).toEqual({
    "bed-1": [
      "y 192-192: x 416-480",
      "y 200-200: x 400-496",
      "y 208-216: x 392-504",
      "y 224-288: x 384-512",
      "y 296-304: x 392-504",
      "y 312-312: x 400-496",
      "y 320-320: x 416-480",
    ],
  })
})
