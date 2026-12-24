import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Direction, type Inputs } from "@/src/sim/input"
import { createGame, type GameState } from "@/src/sim/state"
import { innWorld } from "@/src/sim/rooms"
import { isStuckIn } from "@/src/sim/walking"
import {
  box,
  roomAt,
  type Place,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"
import { NO_SCENERY } from "@/src/sim/buildWorld"

const room = (fields: Partial<RoomMap> = {}): RoomMap => ({
  x: 0,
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
  doors: [],
  litter: [],
  fixtures: [],
  ...fields,
})

/** The den is right of the hall; places are from the hall's corner. */
const DEN_X = 60000

const inHall = ({ x, y }: { x: number; y: number }): Place => ({ x, y })
const inDen = ({ x, y }: { x: number; y: number }): Place => ({
  x: DEN_X + x,
  y,
})

const start: Place = inHall({ x: 20000, y: 20000 })

/** Two rooms, the hall with these walls or fixtures and the den empty. */
const worldWith = (hall: Partial<RoomMap> = {}): World => ({
  rooms: { hall: room(hall), den: room({ x: DEN_X }) },
  playerStarts: [start],
  desk: start,
  seats: [],
  guestRooms: {},
})

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  // With them gone, it would come soon, and nobody could walk or tap.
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
    ).toEqual({ ann: inHall({ x: 20000 + dx, y: 20000 + dy }) })
  })
})

describe("who walks", () => {
  const world = worldWith()
  const denStart: Place = inDen({ x: 20000, y: 20000 })

  it.each([
    ["the same room", start],
    ["different rooms", denStart],
  ])("moves two players in %s by their own input", (_, bobStart) => {
    const places = { ann: start, bob: bobStart }
    const inputs = { ann: walk(1, 0), bob: walk(0, -1) }
    expect(placesAfter(world, places, inputs, 3)).toEqual({
      ann: inHall({ x: 21800, y: 20000 }),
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
    const state = gameOf(world, { ann: start, bob: denStart })
    const next = frozenTick(world, state, { ann: walk(1, 0) })
    expect(next.players[0]).not.toBe(state.players[0])
    expect(next.players[1]).toBe(state.players[1])
  })

  it("ignores malformed input and players who aren't in the game", () => {
    const state = gameOf(world, { ann: start, bob: denStart })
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
    const places = { ann: start, bob: inDen({ x: 20000, y: 20000 }) }
    const inputs = { ann: walk(1, 0), bob: walk(1, 0) }
    expect(placesAfter(world, places, inputs, 20)).toEqual({
      ann: inHall({ x: 22399, y: 20000 }),
      bob: inDen({ x: 32000, y: 20000 }),
    })
  })

  it("keeps the same object for a player pushing against a wall", () => {
    const world = worldWith({ walls: [right] })
    const state = gameOf(world, { ann: { ...start, x: 22399 } })
    const next = frozenTick(world, state, { ann: walk(1, 0) })
    expect(next.players).toBe(state.players)
  })

  // Not even if a single step of theirs would clear the wall.
  it("can't walk while stuck in a wall", () => {
    const world = worldWith({ walls: [box(18000, 18000, 4000, 4000)] })
    const inputs = { ann: walk(1, 1), bob: walk(-1, -1) }
    const places = { ann: start, bob: start }
    expect(placesAfter(world, places, inputs, 20)).toEqual(places)
  })
})

/** Each way, where they are after half a second and after ten. */
describe("walking in the inn", () => {
  // The door is in the front wall, so the entrance is by it at the front.
  const fromDoor = {
    "-1,-1": "24560,37360 then 20801,30401",
    "-1,0": "22800,41600 then 20801,41600",
    "-1,1": "24560,45840 then 24001,46399",
    "0,-1": "28800,35600 then 28800,24001",
    "0,1": "28800,46399 then 28800,46399",
    "1,-1": "33040,37360 then 52799,27201",
    "1,0": "34800,41600 then 46399,41600",
    "1,1": "33040,45840 then 46399,46399",
  }
  const fromSpot = {
    "-1,-1": "24560,30960 then 20801,30401",
    "-1,0": "22800,35200 then 20801,35200",
    "-1,1": "24560,39440 then 20801,43199",
    "0,-1": "28800,29200 then 28800,24001",
    "0,1": "28800,41200 then 28800,46399",
    "1,-1": "33040,30960 then 39999,27201",
    // Up to the bin by the right wall
    "1,0": "34800,35200 then 49599,35200",
    "1,1": "33040,39440 then 46399,46399",
  }

  it.each<[string, string, Record<string, string>]>([
    [
      "hallway",
      "room-3-door",
      {
        "-1,-1": "8560,21360 then 4801,20801",
        "-1,0": "6800,25600 then 4801,25600",
        "-1,1": "8560,29840 then 4801,30399",
        "0,-1": "12800,20801 then 12800,20801",
        "0,1": "12800,30399 then 12800,30399",
        "1,-1": "17040,21360 then 20799,20801",
        "1,0": "18800,25600 then 78399,25600",
        "1,1": "17040,29840 then 78399,30399",
      },
    ],
    [
      "hallway",
      "room-1-door",
      {
        "-1,-1": "34160,21360 then 27201,20801",
        "-1,0": "32400,25600 then 4801,25600",
        "-1,1": "34160,29840 then 4801,30399",
        "0,-1": "38400,20801 then 38400,20801",
        "0,1": "38400,30399 then 38400,30399",
        "1,-1": "42640,21360 then 46399,20801",
        "1,0": "44400,25600 then 78399,25600",
        "1,1": "42640,29840 then 78399,30399",
      },
    ],
    [
      "hallway",
      "desk",
      {
        "-1,-1": "50160,24001 then 27201,20801",
        "-1,0": "48400,25600 then 4801,25600",
        "-1,1": "50160,29840 then 4801,30399",
        "0,-1": "54400,20801 then 54400,20801",
        "0,1": "54400,30399 then 54400,30399",
        "1,-1": "58640,21360 then 71999,20801",
        "1,0": "60400,25600 then 78399,25600",
        "1,1": "58640,29840 then 78399,30399",
      },
    ],
    [
      "hallway",
      "manager-room-door",
      {
        "-1,-1": "59760,21360 then 52801,20801",
        "-1,0": "58000,25600 then 4801,25600",
        "-1,1": "59760,29840 then 4801,30399",
        "0,-1": "64000,20801 then 64000,20801",
        "0,1": "64000,30399 then 64000,30399",
        "1,-1": "68240,21360 then 71999,20801",
        "1,0": "70000,25600 then 78399,25600",
        "1,1": "68240,29840 then 78399,30399",
      },
    ],
    ["room-1", "entrance", fromDoor],
    ["room-1", "guest-spot", fromSpot],
  ])("in %s from %s", (name, marker, expected) => {
    const room = innBefore.rooms[name]
    const from = room.markers[marker]
    // As the expectations are written: from the room's top left corner.
    const fromCorner = ({ x, y }: Place) => `${x - room.x},${y - room.y}`
    const walked = Object.keys(expected).map((way) => {
      const [x, y] = way.split(",").map(Number) as [Direction, Direction]
      const [soon, late] = [10, 200].map((steps) => {
        const places = { ann: from }
        const inputs = { ann: walk(x, y) }
        return placesAfter(innBefore, places, inputs, steps).ann
      })
      return [way, `${fromCorner(soon)} then ${fromCorner(late)}`]
    })
    expect(Object.fromEntries(walked)).toEqual(expected)
  })
})

describe("walking through a door", () => {
  const TILE = CONFIG.unitsPerTile
  /** In the hallway, right in front of the door to room 3. */
  const before = innWorld.rooms.hallway.markers["room-3-door"]
  const northAfter = (from: Place, doors: GameState["doors"]) => {
    let state = { ...gameOf(innWorld, { ann: from }), doors }
    for (let i = 0; i < 60; i += 1) {
      state = frozenTick(innWorld, state, { ann: walk(0, -1) })
    }
    return state.players[0].place
  }
  const closed = createGame(innWorld, { seed: 1, players: [] }).doors
  const open = { ...closed, "hallway/room-3": true }
  /**
   * As far north as anyone gets from a place on the floor of a room, against
   * its back wall: the top of that floor.
   */
  const atBackWallFrom = (room: string, { x, y }: Place) => {
    const floor = innWorld.rooms[room].floors.find(
      (each) =>
        x >= each.x &&
        x < each.x + each.width &&
        y >= each.y &&
        y < each.y + each.height,
    )!
    return floor.y + CONFIG.playerHalfSize + 1
  }
  const atBackWall = atBackWallFrom("hallway", before)

  it("is stopped by it when it is closed", () => {
    expect(northAfter(before, closed)).toEqual({ ...before, y: atBackWall })
  })

  it("goes on into the room beyond when it is open, as far as what stands at its back wall", () => {
    const end = northAfter(before, open)
    expect(roomAt(innWorld, end)).toBe("room-3")
    const { markers, furniture } = innWorld.rooms["room-3"]
    const { playerHalfSize } = CONFIG
    const wall = atBackWallFrom("room-3", { ...markers.entrance, x: before.x })
    const inTheWay = furniture
      .filter(
        ({ x, width }) =>
          x - playerHalfSize <= before.x &&
          before.x <= x + width + playerHalfSize,
      )
      .map(({ y, height }) => y + height + playerHalfSize + 1)
    expect(end).toEqual({ ...before, y: Math.max(wall, ...inTheWay) })
  })

  it("is only through its doorway, and not through the wall beside it", () => {
    // Just past the nearest furniture to the right of the door, a cabinet
    const [cabinet] = innWorld.rooms.hallway.furniture
      .filter(({ x }) => x > before.x)
      .toSorted((one, other) => one.x - other.x)
    const beside = { ...before, x: cabinet.x + cabinet.width + TILE }
    expect(northAfter(beside, open)).toEqual({ ...beside, y: atBackWall })
  })
})

describe("being stuck in the inn", () => {
  const door = innWorld.rooms.hallway.doors.find(
    ({ to }) => to.room === "room-3",
  )!
  const { x, y, width, height } = door.doorway!
  const inDoorway = { x: x + width / 2, y: y + height / 2 }
  const closed = createGame(innWorld, { seed: 1, players: [] }).doors

  it("is so in the doorway of a closed door, as in a wall", () => {
    expect(isStuckIn(innWorld, closed, inDoorway, CONFIG)).toBe(true)
  })

  it("is not so in the doorway of an open door", () => {
    const open = { ...closed, [door.id]: true }
    expect(isStuckIn(innWorld, open, inDoorway, CONFIG)).toBe(false)
  })

  it("is not so where nothing is near", () => {
    const { markers } = innWorld.rooms.hallway
    expect(isStuckIn(innWorld, closed, markers["room-3-door"], CONFIG)).toBe(
      false,
    )
  })
})
