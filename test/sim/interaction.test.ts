import { describe, expect, it } from "vitest"
import { Position } from "@/src/old/ecs/components"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import { createFixtureTargetingSystem } from "@/src/old/ecs/systems/fixtureTargeting"
import { createGameWorld } from "@/src/old/ecs/world"
import { guestRoomMaps } from "@/src/old/game/roomContent"
import type { RoomState } from "@/src/old/game/roomState"
import { extractFixturePlacements } from "@/src/old/maps/tiled"
import { CONFIG } from "@/src/sim/config"
import { interactionsOf } from "@/src/sim/interaction"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Mud } from "@/src/sim/state"
import {
  NO_SCENERY,
  box,
  type Door,
  type Fixture,
  type Litter,
  type Place,
  type World,
} from "@/src/sim/world"
import { deepFreeze } from "./frozen"

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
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

const door: Door = {
  ...box(20000, 20000, 6400, 3200),
  to: { map: "den", marker: "middle" },
}

const bed: Fixture = {
  ...box(20000, 28000, 6400, 3200),
  id: "bed",
  type: "bed",
  startsDone: false,
  workSteps: 80,
}
/** The bed as a job that nobody has started on. */
const bedJob = { ...bed, work: 0 }

/** A hall and a den of the same size, with these fixtures in each. */
const worldWith = (
  hall: readonly Fixture[],
  den: readonly Fixture[] = [],
): World => {
  const room = {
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
    maps: {
      hall: { ...room, doors: [door], fixtures: hall },
      den: {
        ...room,
        markers: { middle: { x: 5000, y: 5000 } },
        doors: [],
        fixtures: den,
      },
    },
    playerStarts: [{ map: "den", x: 5000, y: 5000 }],
    desk: { map: "den", x: 5000, y: 5000 },
    guestRooms: {},
  }
}

const inHall = (x: number, y: number): Place => ({ map: "hall", x, y })

// The door's bottom edge is at 23200 and the bed's top edge at 28000.
const nearBoth = inHall(23000, 25600)
const nearDoor = inHall(23000, 24000)
const nearNothing = inHall(5000, 5000)

describe("what a tap would do", () => {
  it("is to open the door in reach, or nothing", () => {
    const world = worldWith([])
    const state = gameOf(world, { ann: nearDoor, bob: nearNothing })
    expect(answersIn(world, state)).toEqual({
      ann: { tap: { kind: "door", door }, hold: null },
      bob: { tap: null, hold: null },
    })
  })
})

describe("what a tap would do beside things on the floor", () => {
  const cup = {
    ...box(22000, 25000, 800, 800),
    id: "cup",
    kind: "tray",
  } as const
  const lid = { ...cup, ...box(23600, 25000, 800, 800), id: "lid" }
  const pickUp = (id: string) => ({ kind: "pickUp", id })
  const littered = (...litter: Litter[]): World => {
    const world = worldWith([bed])
    const { hall, den } = world.maps
    return { ...world, maps: { den, hall: { ...hall, litter } } }
  }
  const tapAt = (
    place: Place,
    world: World,
    change: Partial<GameState> = {},
  ) => {
    const state = { ...gameOf(world, { ann: place }), ...change }
    return answersIn(world, state).ann.tap
  }

  it("is to pick up the nearest one in reach that still lies there", () => {
    const world = littered(cup, lid)
    expect(tapAt(inHall(22000, 28000), world)).toEqual(pickUp("cup"))
    expect(tapAt(inHall(24000, 28000), world)).toEqual(pickUp("lid"))
    const litter = { cup: true, lid: false }
    expect(tapAt(inHall(24000, 28000), world, { litter })).toEqual(
      pickUp("cup"),
    )
    // Its bottom edge is at 25800 and reach is 3200.
    expect(tapAt(inHall(22400, 29001), world)).toBeNull()
    expect(tapAt({ ...nearBoth, map: "den" }, world)).toBeNull()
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
          keySlot: { ...box(22000, 26000, 800, 800), map: "hall", label: "1" },
        },
      },
    }
    const [waiting] = createGame(innWorld, { seed: 1, players: [] }).guests
    const guests = [{ ...waiting, place: at }]
    const inHand = { den: { kind: "player", id: "ann" } } as const
    for (const keys of [{ den: "rack" } as const, inHand]) {
      expect(tapAt(at, world, { keys, guests })).toEqual(pickUp("cup"))
    }
    const gone = { litter: { cup: false } }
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

describe("what a hold would do", () => {
  it("is to work on the fixture in reach, without hiding the door", () => {
    const world = worldWith([bed])
    const state = gameOf(world, { ann: nearBoth, bob: nearDoor })
    expect(answersIn(world, state)).toEqual({
      ann: { tap: { kind: "door", door }, hold: bedJob },
      bob: { tap: { kind: "door", door }, hold: null },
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
    const denBed = { ...bed, id: "den-bed" }
    const places = { ann: nearBoth, bob: { ...nearBoth, map: "den" } }
    const both = worldWith([bed], [denBed])
    expect(answersIn(both, gameOf(both, places))).toEqual({
      ann: { tap: { kind: "door", door }, hold: bedJob },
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
    workSteps: 40,
    work: 3,
  }
  const muddy = (world: World, places: Record<string, Place>, ...all: Mud[]) =>
    answersIn(world, { ...gameOf(world, places), mud: all })

  it("is in the player's own room, without hiding the door", () => {
    const places = { ann: nearBoth, bob: { ...nearBoth, map: "den" } }
    expect(muddy(worldWith([]), places, mud)).toEqual({
      ann: { tap: { kind: "door", door }, hold: answer },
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
  const markerPlace = (map: string, marker: string): Place => ({
    map,
    ...innWorld.maps[map].markers[marker],
  })

  it.each<[string, Place, string | null, string | null]>([
    ["the first start", innWorld.playerStarts[0], null, null],
    ["the second start", innWorld.playerStarts[1], null, null],
    ["room 1's door", markerPlace("hallway", "room-1-door"), "room-1", null],
    ["room 2's door", markerPlace("hallway", "room-2-door"), "room-2", null],
    [
      "the manager's door",
      { map: "lobby", x: 3 * 3200, y: 4.6 * 3200 },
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
      // It is shut to players.
      "the front door",
      { map: "lobby", x: 12 * 3200, y: 5 * 3200 },
      null,
      null,
    ],
    [
      "the manager's bed",
      { map: "manager-room", x: 8000, y: 18400 },
      null,
      null,
    ],
    ["inside room 1", markerPlace("room-1", "entrance"), "hallway", null],
    ["inside room 2", markerPlace("room-2", "entrance"), "hallway", null],
    ["bed 1", { map: "room-1", x: 44800, y: 30400 }, null, null],
    [
      "bed 2, which is unmade, with a pillow beside it",
      { map: "room-2", x: 41000, y: 30400 },
      ...(["pillow-1", "bed-2"] as const),
    ],
    ["the leak", { map: "room-2", x: 43000, y: 36800 }, null, "leak-1"],
  ])("at %s", (_, place, tapping, fixture) => {
    const { tap, hold } = answersIn(
      innWorld,
      gameOf(innWorld, { ann: place }),
    ).ann
    const tapped =
      tap?.kind === "door"
        ? tap.door.to.map
        : tap?.kind === "pickUp"
          ? tap.id
          : tap
    expect([tapped, hold?.id ?? null]).toEqual([tapping, fixture])
  })
})

/*
 * Standing all over room 2 in both games, with the bed unmade and the leak
 * dripping. This goes when the old game does (5.1).
 */
describe("holding, compared with the old game", () => {
  it("works on the same fixture from the same places in room 2", () => {
    const oldFixtures = extractFixturePlacements(guestRoomMaps.room1)
    const oldWorld = createGameWorld()
    const player = spawnPlayer(oldWorld, { x: 0, y: 0 })
    let chosen: string | null = null
    const target = createFixtureTargetingSystem(player, {
      fixtures: oldFixtures.map((fixture) => ({
        ...fixture,
        state: "dirty",
      })),
      setActiveFixtureId: (id: string | null) => {
        chosen = id
      },
    } as unknown as RoomState)
    const { width, height, fixtures } = innWorld.maps["room-2"]
    const oldIds = oldFixtures.map(({ id }) => id)
    const held = { old: [] as string[], new: [] as string[] }
    for (let x = 0; x <= width; x += 800) {
      for (let y = 0; y <= height; y += 800) {
        Position.x[player] = x / 100
        Position.y[player] = y / 100
        target(oldWorld, 1 / 60)
        const oldFixture = fixtures[oldIds.indexOf(chosen ?? "")]
        held.old.push(`${x},${y}: ${oldFixture?.id}`)
        const game = gameOf(innWorld, { ann: { map: "room-2", x, y } })
        const state = {
          ...game,
          fixtures: { ...game.fixtures, "bed-2": { done: false, work: 0 } },
        }
        const { hold } = answersIn(innWorld, state).ann
        held.new.push(`${x},${y}: ${hold?.id}`)
      }
    }
    for (const id of ["bed-2", "leak-1"]) {
      expect(held.old.some((line) => line.endsWith(id))).toBe(true)
    }
    expect(held.new).toEqual(held.old)
  })
})
