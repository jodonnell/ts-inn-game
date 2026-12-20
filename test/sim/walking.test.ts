import { describe, expect, it } from "vitest"
import { Position } from "@/src/old/ecs/components"
import { spawnPlayer } from "@/src/old/ecs/entities/player"
import {
  createInputSystem,
  createMovementSystem,
} from "@/src/old/ecs/systems/movement"
import { createGameWorld } from "@/src/old/ecs/world"
import { guestRoomMaps } from "@/src/old/game/roomContent"
import {
  extractCollisionWalls,
  extractFixturePlacements,
} from "@/src/old/maps/tiled"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Direction, type Inputs } from "@/src/sim/input"
import { createGame, type GameState } from "@/src/sim/state"
import {
  NO_SCENERY,
  box,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"

const room = (fields: Partial<RoomMap> = {}): RoomMap => ({
  width: 60000,
  height: 60000,
  walls: [],
  furniture: [],
  floors: [],
  windows: [],
  lamps: [],
  scenery: NO_SCENERY,
  markers: {},
  doors: [],
  litter: [],
  fixtures: [],
  ...fields,
})

const start: Place = { map: "hall", x: 20000, y: 20000 }

/** Two rooms, the hall with these walls or fixtures and the den empty. */
const worldWith = (hall: Partial<RoomMap> = {}): World => ({
  maps: { hall: room(hall), den: room() },
  playerStarts: [start],
  desk: start,
  guestRooms: {},
})

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  // With them gone, it would come soon, and nobody could walk or tap.
  report: null,
})

const walk = (moveX: Direction, moveY: Direction) => ({
  ...NO_INPUT,
  moveX,
  moveY,
})

/** Where everyone is after some steps of the same input. */
const placesAfter = (
  world: World,
  places: Record<string, Place>,
  inputs: Inputs,
  steps = 1,
) => {
  let state = gameOf(world, places)
  for (let i = 0; i < steps; i += 1) state = frozenTick(world, state, inputs)
  return Object.fromEntries(state.players.map(({ id, place }) => [id, place]))
}

describe("walking in the open", () => {
  it.each<[Direction, Direction, number, number]>([
    [1, 0, 600, 0],
    [-1, 0, -600, 0],
    [0, 1, 0, 600],
    [0, -1, 0, -600],
    [1, 1, 424, 424],
    [-1, 1, -424, 424],
    [1, -1, 424, -424],
    [-1, -1, -424, -424],
  ])("goes at one speed every way: %i, %i", (moveX, moveY, dx, dy) => {
    expect(
      placesAfter(worldWith(), { ann: start }, { ann: walk(moveX, moveY) }),
    ).toEqual({ ann: { map: "hall", x: 20000 + dx, y: 20000 + dy } })
  })
})

describe("who walks", () => {
  const world = worldWith()
  const inDen: Place = { ...start, map: "den" }

  it.each([
    ["the same room", start],
    ["different rooms", inDen],
  ])("moves two players in %s by their own input", (_, bobStart) => {
    const places = { ann: start, bob: bobStart }
    const inputs = { ann: walk(1, 0), bob: walk(0, -1) }
    expect(placesAfter(world, places, inputs, 3)).toEqual({
      ann: { map: "hall", x: 21800, y: 20000 },
      bob: { ...bobStart, y: 18200 },
    })
  })

  it("lets players walk through each other", () => {
    const places = { ann: start, bob: { ...start, x: 22000 } }
    const inputs = { ann: walk(1, 0), bob: walk(-1, 0) }
    expect(placesAfter(world, places, inputs, 5)).toEqual({
      ann: { ...start, x: 23000 },
      bob: { ...start, x: 19000 },
    })
  })

  it("keeps the same object for a player who stays still", () => {
    const state = gameOf(world, { ann: start, bob: inDen })
    const next = frozenTick(world, state, { ann: walk(1, 0) })
    expect(next.players[0]).not.toBe(state.players[0])
    expect(next.players[1]).toBe(state.players[1])
  })

  it("ignores malformed input and players who aren't in the game", () => {
    const state = gameOf(world, { ann: start, bob: inDen })
    const inputs = {
      ann: { ...walk(1, 0), moveX: 5 },
      bob: "right",
      eve: walk(1, 0),
    } as unknown as Inputs
    expect(frozenTick(world, state, inputs).players).toBe(state.players)
    const noInputs = null as unknown as Inputs
    expect(frozenTick(world, state, noInputs).players).toBe(state.players)
  })
})

/*
 * A body reaches 1600 units each way from its place, and touching counts as a
 * hit, so the nearest a place can be to a wall is 1601.
 */
describe("walking into things", () => {
  const right = box(24000, 10000, 100, 20000)
  const left = box(15900, 10000, 100, 20000)
  const below = box(10000, 24000, 20000, 100)
  const above = box(10000, 15900, 20000, 100)

  it.each<[string, Direction, Direction, object]>([
    ["right", 1, 0, { x: 22399 }],
    ["left", -1, 0, { x: 17601 }],
    ["down", 0, 1, { y: 22399 }],
    ["up", 0, -1, { y: 17601 }],
    ["down and right", 1, 1, { x: 22399, y: 22399 }],
    ["up and left", -1, -1, { x: 17601, y: 17601 }],
  ])("stops right up against a thin wall going %s", (_, x, y, stop) => {
    const world = worldWith({ walls: [right, left, below, above] })
    const inputs = { ann: walk(x, y) }
    expect(placesAfter(world, { ann: start }, inputs, 20)).toEqual({
      ann: { ...start, ...stop },
    })
  })

  it.each<[string, Direction, Direction, object]>([
    ["right", 1, 0, { x: 21799 }],
    ["left", -1, 0, { x: 18201 }],
    ["down", 0, 1, { y: 21799 }],
    ["up", 0, -1, { y: 18201 }],
  ])("steps straight back off a wall after going %s", (_, x, y, back) => {
    const world = worldWith({ walls: [right, left, below, above] })
    const against = placesAfter(world, { ann: start }, { ann: walk(x, y) }, 20)
    const away = { ann: walk(-x as Direction, -y as Direction) }
    expect(placesAfter(world, against, away)).toEqual({
      ann: { ...start, ...back },
    })
  })

  it("stops at furniture as at a wall", () => {
    const world = worldWith({ furniture: [{ ...right, kind: "wardrobe" }] })
    expect(placesAfter(world, { ann: start }, { ann: walk(1, 0) }, 20)).toEqual(
      { ann: { ...start, x: 22399 } },
    )
  })

  it("stops at the first wall in the way, however far a step goes", () => {
    const world = worldWith({ walls: [box(40000, 10000, 100, 20000), right] })
    const state = gameOf(world, { ann: start })
    const fast = { ...CONFIG, playerSpeed: 30000 }
    const next = frozenTick(world, state, { ann: walk(1, 0) }, fast)
    expect(next.players[0].place).toEqual({ ...start, x: 22399 })
  })

  it("slides along a wall at the speed of a diagonal", () => {
    const world = worldWith({ walls: [right] })
    const against = { ...start, x: 22399 }
    const inputs = { ann: walk(1, 1) }
    expect(placesAfter(world, { ann: against }, inputs, 2)).toEqual({
      ann: { ...against, y: 20848 },
    })
  })

  it("doesn't cut a corner that a diagonal step would jump over", () => {
    const world = worldWith({ walls: [box(21700, 21700, 5000, 5000)] })
    const inputs = { ann: walk(1, 1) }
    expect(placesAfter(world, { ann: start }, inputs, 4)).toEqual({
      ann: { ...start, x: 21696, y: 20099 },
    })
  })

  it("doesn't fit through a gap as wide as a body", () => {
    const gapOf = (width: number) =>
      worldWith({
        walls: [
          box(10000, 22000, 8400, 100),
          box(18400 + width, 22000, 9000, 100),
        ],
      })
    const inputs = { ann: walk(0, 1) }
    const places = { ann: start }
    expect(placesAfter(gapOf(3200), places, inputs, 9).ann.y).toBe(20399)
    expect(placesAfter(gapOf(3202), places, inputs, 9).ann.y).toBe(20399)
    const centred = { ann: { ...start, x: 20001 } }
    expect(placesAfter(gapOf(3202), centred, inputs, 9).ann.y).toBe(25400)
  })

  it("is blocked by beds as by walls", () => {
    const bed = { type: "bed", workSteps: 1, startsDone: true } as const
    const world = worldWith({
      fixtures: [
        { ...bed, ...right, id: "cot" },
        { ...bed, ...left, id: "crib" },
      ],
    })
    const places = { ann: start, bob: start }
    const inputs = { ann: walk(1, 0), bob: walk(-1, 0) }
    expect(placesAfter(world, places, inputs, 20)).toEqual({
      ann: { ...start, x: 22399 },
      bob: { ...start, x: 17601 },
    })
  })

  it("is blocked only by what is in the same room", () => {
    const world = worldWith({ walls: [right] })
    const places = { ann: start, bob: { ...start, map: "den" } }
    const inputs = { ann: walk(1, 0), bob: walk(1, 0) }
    expect(placesAfter(world, places, inputs, 20)).toEqual({
      ann: { map: "hall", x: 22399, y: 20000 },
      bob: { map: "den", x: 32000, y: 20000 },
    })
  })

  it("keeps the same object for a player pushing against a wall", () => {
    const world = worldWith({ walls: [right] })
    const state = gameOf(world, { ann: { ...start, x: 22399 } })
    const next = frozenTick(world, state, { ann: walk(1, 0) })
    expect(next.players).toBe(state.players)
  })

  // The old game let someone out if a single step of theirs cleared the wall.
  it("can't walk while stuck in a wall", () => {
    const world = worldWith({ walls: [box(18000, 18000, 4000, 4000)] })
    const inputs = { ann: walk(1, 1), bob: walk(-1, -1) }
    const places = { ann: start, bob: start }
    expect(placesAfter(world, places, inputs, 20)).toEqual(places)
  })
})

/*
 * Walks both games side by side. This goes when the old game does (5.1).
 */
describe("walking in the inn compared with the old game", () => {
  const OLD_MAPS = { hallway: "hallway", "room-1": "room", "room-2": "room1" }
  const WAYS = [-1, 0, 1].flatMap((x) =>
    [-1, 0, 1].map((y) => [x, y] as [Direction, Direction]),
  )
  const OLD_STEPS_PER_STEP = 60 / CONFIG.stepsPerSecond

  const runs = Object.entries(OLD_MAPS)
    .flatMap(([map, oldMap]) =>
      Object.entries(innBefore.maps[map].markers).flatMap(([marker, from]) =>
        WAYS.map(([x, y]) => ({ map, oldMap, marker, from, x, y })),
      ),
    )
    // Here the old game's shorter steps clear the corner of the furniture a
    // moment earlier. No player arrives at the desk.
    .filter(({ marker, x, y }) => !(marker === "desk" && x === -1 && y === -1))

  it.each(runs)("$map, $marker, $x $y", ({ map, oldMap, from, x, y }) => {
    const old = guestRoomMaps[oldMap]
    const oldWorld = createGameWorld()
    const player = spawnPlayer(oldWorld, { x: from.x / 100, y: from.y / 100 })
    const systems = [
      createInputSystem(player, { getMovement: () => ({ x, y }) }),
      createMovementSystem(player, [
        ...extractCollisionWalls(old),
        // Only there does room 2 still have a leak.
        ...extractFixturePlacements(old).filter(({ type }) => type === "bed"),
      ]),
    ]
    let state = gameOf(innBefore, { ann: { map, ...from } })
    for (let step = 0; step < 200; step += 1) {
      for (let i = 0; i < OLD_STEPS_PER_STEP; i += 1) {
        for (const system of systems) system(oldWorld, 1 / 60)
      }
      state = frozenTick(innBefore, state, { ann: walk(x, y) })
      const { place } = state.players[0]
      // The old game stops up to one of its own 2 px steps short of a wall.
      const gapX = Math.abs(place.x / 100 - Position.x[player])
      const gapY = Math.abs(place.y / 100 - Position.y[player])
      expect(Math.max(gapX, gapY)).toBeLessThanOrEqual(2.01)
    }
  })
})
