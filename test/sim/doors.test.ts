import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"
import {
  NO_SCENERY,
  box,
  type Door,
  type Place,
  type World,
} from "@/src/sim/world"
import { areasOf } from "./areas"
import { frozenTick } from "./frozen"
import { innBefore } from "./oldHallway"
import { inRoom } from "../places"

const press = { ...NO_INPUT, interactPressed: true, interactHeld: true }

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...createGame(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  // With them gone, it would come soon, and nobody could walk or tap.
  report: null,
})

const placesIn = (state: GameState) =>
  Object.fromEntries(state.players.map(({ id, place }) => [id, place]))

const markerPlace = (room: string, marker: string): Place =>
  innWorld.rooms[room].markers[marker]

describe("the doors of the inn", () => {
  const room1Door = markerPlace("hallway", "room-1-door")
  const room2Door = markerPlace("hallway", "room-2-door")
  const lobbyDoor = markerPlace("hallway", "lobby-door")
  const managerDoor = markerPlace("lobby", "manager-room-door")
  // E is for a guest at the desk until right up to it.
  const byManagerDoor = {
    ...managerDoor,
    y: innWorld.rooms.lobby.y + 4.6 * CONFIG.unitsPerTile,
  }

  it.each([
    ["room 1's door", room1Door, "room-1", room1Door],
    ["room 2's door", room2Door, "room-2", room2Door],
    ["the manager's door", byManagerDoor, "manager-room", managerDoor],
    ["the lobby's door", lobbyDoor, "lobby", lobbyDoor, "hallway-door"],
  ])("go there and back through %s", (_, from, map, back, at = "entrance") => {
    const there = frozenTick(innWorld, gameOf(innWorld, { ann: from }), {
      ann: press,
    })
    expect(placesIn(there)).toEqual({ ann: markerPlace(map, at) })
    const returned = frozenTick(innWorld, there, { ann: press })
    expect(placesIn(returned)).toEqual({ ann: back })
  })
})

const room = {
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
  litter: [],
  fixtures: [],
}

/** The den is right of the hall, whose corner is the inn's. */
const DEN_X = 60000

const inHall = (x: number, y: number): Place => ({ x, y })
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })
const toLeft = { room: "den", marker: "left" }
const toRight = { room: "den", marker: "right" }
const left: Place = inDen(5000, 5000)
const right: Place = inDen(9000, 5000)

/** A hall with these doors, and a den with none. */
const worldWith = (doors: readonly Door[]): World => ({
  rooms: {
    hall: { ...room, markers: {}, doors },
    den: { ...room, x: DEN_X, markers: { left, right }, doors: [] },
  },
  playerStarts: [left],
  desk: left,
  guestRooms: {},
})

/*
 * Reach is 3200 units from a player's centre to the nearest edge of the door,
 * which itself is in reach.
 */
describe("the reach of a door", () => {
  const world = worldWith([{ ...box(20000, 20000, 6400, 3200), to: toLeft }])

  it.each<[string, Place, boolean]>([
    ["inside it", inHall(23000, 21000), true],
    ["as far below as reach goes", inHall(23000, 26400), true],
    ["one unit further below", inHall(23000, 26401), false],
    ["as far above as reach goes", inHall(23000, 16800), true],
    ["one unit further above", inHall(23000, 16799), false],
    ["as far left as reach goes", inHall(16800, 21000), true],
    ["one unit further left", inHall(16799, 21000), false],
    ["as far right as reach goes", inHall(29600, 21000), true],
    ["one unit further right", inHall(29601, 21000), false],
    // 1920 and 2560 off a corner is 3200 away
    ["as far off a corner as reach goes", inHall(28320, 25760), true],
    ["one unit further off a corner", inHall(28321, 25760), false],
  ])("counts from %s: %o, %s", (_, place, isInReach) => {
    const next = frozenTick(world, gameOf(world, { ann: place }), {
      ann: press,
    })
    expect(placesIn(next)).toEqual({ ann: isInReach ? left : place })
  })

  it("comes from the config", () => {
    const place = inHall(23000, 23300)
    const state = gameOf(world, { ann: place })
    const placeWith = (reach: number) =>
      placesIn(frozenTick(world, state, { ann: press }, { ...CONFIG, reach }))
    expect(placeWith(100)).toEqual({ ann: left })
    expect(placeWith(99)).toEqual({ ann: place })
  })
})

describe("two doors in reach", () => {
  const leftDoor = { ...box(20000, 20000, 2000, 2000), to: toLeft }
  const rightDoor = { ...box(24000, 20000, 2000, 2000), to: toRight }

  it.each([
    ["the nearer", [leftDoor, rightDoor], 22999, left],
    ["the nearer", [leftDoor, rightDoor], 23001, right],
    ["the nearer", [rightDoor, leftDoor], 22999, left],
    ["the nearer", [rightDoor, leftDoor], 23001, right],
    ["the first listed of two as near", [leftDoor, rightDoor], 23000, left],
    ["the first listed of two as near", [rightDoor, leftDoor], 23000, right],
  ])("opens %s: %#", (_, doors, x, end) => {
    const world = worldWith(doors)
    const state = gameOf(world, { ann: inHall(x, 21000) })
    const next = frozenTick(world, state, { ann: press })
    expect(placesIn(next)).toEqual({ ann: end })
  })
})

describe("who goes through a door", () => {
  const entrance = markerPlace("room-1", "entrance")
  const atDoor = markerPlace("hallway", "room-1-door")
  const atOtherDoor = markerPlace("hallway", "room-2-door")
  const inRoom2 = markerPlace("room-2", "guest-spot")

  it.each([
    ["beside them", atDoor],
    ["at another door", atOtherDoor],
    ["in another room", inRoom2],
  ])("takes only whoever pressed, with the other %s", (_, bobStart) => {
    const state = gameOf(innWorld, { ann: atDoor, bob: bobStart })
    const next = frozenTick(innWorld, state, { ann: press })
    expect(placesIn(next)).toEqual({ ann: entrance, bob: bobStart })
    expect(next.players[1]).toBe(state.players[1])
  })

  it("takes two through the same door in the same step", () => {
    const state = gameOf(innWorld, { ann: atDoor, bob: atDoor })
    const next = frozenTick(innWorld, state, { ann: press, bob: press })
    expect(placesIn(next)).toEqual({ ann: entrance, bob: entrance })
  })

  it("lets two swap rooms in the same step", () => {
    const state = gameOf(innWorld, { ann: atDoor, bob: entrance })
    const next = frozenTick(innWorld, state, { ann: press, bob: press })
    expect(placesIn(next)).toEqual({ ann: entrance, bob: atDoor })
  })

  it("leaves someone in another room at the same spot as the door", () => {
    const world = worldWith([{ ...box(20000, 20000, 2000, 2000), to: toLeft }])
    const places = {
      ann: inHall(21000, 21000),
      bob: inDen(21000, 21000),
    }
    const state = gameOf(world, places)
    const next = frozenTick(world, state, { ann: press, bob: press })
    expect(placesIn(next)).toEqual({ ann: left, bob: places.bob })
  })

  it("ignores malformed presses and people who aren't in the game", () => {
    const state = gameOf(innWorld, { ann: atDoor, bob: entrance })
    const inputs = {
      ann: { ...press, interactPressed: "yes" },
      bob: { ...press, moveX: 5 },
      eve: press,
    } as unknown as Inputs
    expect(frozenTick(innWorld, state, inputs).players).toBe(state.players)
  })
})

describe("when a door opens", () => {
  const atDoor = markerPlace("hallway", "room-1-door")
  const inRoom = markerPlace("room-1", "entrance")
  const hold = { ...NO_INPUT, interactHeld: true }

  it("is once a press, however long it is held", () => {
    let state = gameOf(innWorld, { ann: atDoor, bob: inRoom })
    state = frozenTick(innWorld, state, { ann: press, bob: press })
    for (let i = 0; i < 5; i += 1) {
      expect(placesIn(state)).toEqual({ ann: inRoom, bob: atDoor })
      state = frozenTick(innWorld, state, { ann: hold, bob: hold })
    }
  })

  it("is on a tap that was let go before the step", () => {
    const tap = { ...NO_INPUT, interactPressed: true }
    const state = gameOf(innWorld, { ann: atDoor, bob: inRoom })
    const next = frozenTick(innWorld, state, { ann: tap, bob: tap })
    expect(placesIn(next)).toEqual({ ann: inRoom, bob: atDoor })
  })

  it("is when let go, beside a fixture that needs work too", () => {
    const hallDoor = { ...box(20000, 20000, 2000, 2000), to: toLeft }
    const world = worldWith([hallDoor])
    const bed = {
      ...box(20000, 24000, 2000, 2000),
      id: "bed",
      type: "bed",
      startsDone: false,
      workSteps: 80,
    } as const
    const hall = { ...world.rooms.hall, fixtures: [bed] }
    const unmade = { ...world, rooms: { ...world.rooms, hall } }
    const state = gameOf(unmade, { ann: inHall(21000, 23000) })
    const waiting = frozenTick(unmade, state, { ann: press })
    expect(placesIn(waiting)).toEqual(placesIn(state))
    const next = frozenTick(unmade, waiting, { ann: NO_INPUT })
    expect(next).toStrictEqual({
      ...state,
      step: 2,
      players: [{ id: "ann", place: left }],
    })
  })

  it("isn't by walking into it, or by holding", () => {
    const world = worldWith([{ ...box(20000, 20000, 2000, 2000), to: toLeft }])
    let state = gameOf(world, { ann: inHall(21000, 25000) })
    for (let i = 0; i < 5; i += 1) {
      state = frozenTick(world, state, { ann: { ...hold, moveY: -1 } })
    }
    expect(placesIn(state)).toEqual({ ann: inHall(21000, 22000) })
  })

  // Reach ends at 25200, and a step is 600.
  it("is from where the player has walked to, arriving on the marker", () => {
    const world = worldWith([{ ...box(20000, 20000, 2000, 2000), to: toLeft }])
    const state = gameOf(world, {
      ann: inHall(21000, 25800),
      bob: inHall(21000, 25200),
    })
    const next = frozenTick(world, state, {
      ann: { ...press, moveY: -1 },
      bob: { ...press, moveY: 1 },
    })
    expect(placesIn(next)).toEqual({ ann: left, bob: inHall(21000, 25800) })
  })
})

/*
 * Presses all over each room, at doors alone, without the key rack, which goes
 * ahead of them: keys.test.ts has the two together.
 */
describe("where the doors of the inn open from", () => {
  // In the front wall, so the room's bottom edge cuts the last row off.
  const roomDoor = [
    "y 416-416: x 256-320",
    "y 424-424: x 240-336",
    "y 432-440: x 232-344",
    "y 448-480: x 224-352",
    "y 488-496: x 232-344",
    "y 504-504: x 240-336",
  ]

  it.each([
    [
      "hallway",
      [
        "y 160-160: x 96-160 352-416 608-672",
        "y 168-168: x 80-176 336-432 592-688",
        "y 176-184: x 72-184 328-440 584-696",
        "y 192-224: x 64-192 320-448 576-704",
        "y 232-240: x 72-184 328-440 584-696",
        "y 248-248: x 80-176 336-432 592-688",
        "y 256-256: x 96-160 352-416 608-672",
      ],
    ],
    ["room-1", roomDoor],
    ["room-2", roomDoor],
  ])("%s", (map, door) => {
    const noRack = { ...innBefore, guestRooms: {} }
    const room = noRack.rooms[map]
    const opened = areasOf(room, (x, y) => {
      // Its right and bottom edges are outside it, in no room.
      if (x === room.width || y === room.height) return null
      const state = gameOf(noRack, { ann: inRoom(map, { x, y }, noRack) })
      const next = frozenTick(noRack, state, { ann: press })
      return next.players[0].place === state.players[0].place ? null : "door"
    })
    expect(opened).toEqual({ door })
  })
})
