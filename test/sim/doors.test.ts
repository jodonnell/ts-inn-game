import { isDeepStrictEqual } from "node:util"
import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { isInDoorway } from "@/src/sim/doors"
import { isNear, isWithin } from "@/src/sim/reach"
import { innWorld } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { interactionsOf } from "@/src/sim/interaction"
import {
  box,
  findRoom,
  type Door,
  type InnDoor,
  type Place,
  type World,
} from "@/src/sim/world"
import { isStuckIn } from "@/src/sim/walking"
import { areasOf } from "./areas"
import { frozenTick } from "./frozen"
import { at, DAY, HOUR } from "./saturday"
import { innBefore } from "./oldHallway"
import { inFrontOf, inRoom } from "../places"
import { dusted } from "../dusted"
import { doorIdOf } from "@/src/sim/buildWorld"
import { PRESS } from "./states"
import { EMPTY_ROOM } from "./emptyRoom"
import { busyMorning } from "./busyMorning"

const gameOf = (world: World, places: Record<string, Place>): GameState => ({
  ...busyMorning(world, { seed: 1, players: [] }),
  players: Object.entries(places).map(([id, place]) => ({ id, place })),
  guests: [],
  mud: [],
  // With them gone, it would come soon, and nobody could walk or tap.
})

const placesIn = (state: GameState) =>
  Object.fromEntries(state.players.map(({ id, place }) => [id, place]))

const markerPlace = (room: string, marker: string): Place =>
  innWorld.rooms[room].markers[marker]

/** The ids of the doors that are open. */
const openIn = ({ doors }: GameState) =>
  Object.keys(doors).filter((id) => doors[id])

describe("the doors of the inn", () => {
  const room3Door = markerPlace("hallway", "room-3-door")
  const room1Door = markerPlace("hallway", "room-1-door")
  const lobbyDoor = markerPlace("hallway", "lobby-door")
  const managerDoor = markerPlace("lobby", "manager-room-door")
  // E is for a guest at the desk until right up to it.
  const byManagerDoor = {
    ...managerDoor,
    y: innWorld.rooms.lobby.y + 4.6 * CONFIG.unitsPerTile,
  }

  it.each([
    ["room 3's door", room3Door, "hallway/room-3"],
    [
      "room 3's door, from inside",
      markerPlace("room-3", "entrance"),
      "hallway/room-3",
    ],
    ["room 1's door", room1Door, "hallway/room-1"],
    ["the manager's door", byManagerDoor, "lobby/manager-room"],
    [
      "the manager's door, from inside",
      markerPlace("manager-room", "entrance"),
      "lobby/manager-room",
    ],
    ["the front door", markerPlace("lobby", "front-door"), "lobby/street"],
    [
      "the front door, from the street",
      markerPlace("street", "front-door"),
      "lobby/street",
    ],
    ["the lobby's door", lobbyDoor, "hallway/lobby"],
    [
      "the lobby's door, from the lobby",
      markerPlace("lobby", "hallway-door"),
      "hallway/lobby",
    ],
  ])(
    "opens and closes %s with a press each, and nobody moves",
    (_, from, id) => {
      const opened = frozenTick(innWorld, gameOf(innWorld, { ann: from }), {
        ann: PRESS,
      })
      expect(openIn(opened)).toEqual([id])
      expect(placesIn(opened)).toEqual({ ann: from })
      const closed = frozenTick(innWorld, opened, { ann: PRESS })
      expect(openIn(closed)).toEqual([])
      expect(placesIn(closed)).toEqual({ ann: from })
    },
  )
})

const room = {
  ...EMPTY_ROOM,
  x: 0,
  y: 0,
  width: 60000,
  height: 60000,
}

/** The den is right of the hall, whose corner is the inn's. */
const DEN_X = 60000

const inHall = (x: number, y: number): Place => ({ x, y })
const inDen = (x: number, y: number): Place => ({ x: DEN_X + x, y })
const toLeft = { room: "den", marker: "left" }
const toRight = { room: "attic", marker: "right" }
const left: Place = inDen(5000, 5000)
const right: Place = { x: 2 * DEN_X + 9000, y: 5000 }

/** A hall with these doors, a den and an attic with none. */
const worldWith = (doors: readonly Door[]): World => ({
  rooms: {
    hall: {
      ...room,
      markers: {},
      doors: doors.map((door) => ({ ...door, id: doorIdOf("hall", door) })),
    },
    den: { ...room, x: DEN_X, markers: { left }, doors: [] },
    attic: { ...room, x: 2 * DEN_X, markers: { right }, doors: [] },
  },
  playerStarts: [left],
  desk: left,
  seats: [],
  guestRooms: {},
})

/** The doors that the hall leads to, by their ids. */
const LEFT = "den/hall"
const RIGHT = "attic/hall"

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
      ann: PRESS,
    })
    expect(openIn(next)).toEqual(isInReach ? [LEFT] : [])
  })

  it("comes from the config", () => {
    const place = inHall(23000, 23300)
    const state = gameOf(world, { ann: place })
    const openWith = (reach: number) =>
      openIn(frozenTick(world, state, { ann: PRESS }, { ...CONFIG, reach }))
    expect(openWith(100)).toEqual([LEFT])
    expect(openWith(99)).toEqual([])
  })
})

/*
 * An open door is closed from further away than it is opened, as its doorway has
 * to be clear: what is left of the ordinary reach is hard to find.
 */
describe("the reach of an open door", () => {
  const door = box(20000, 20000, 6400, 3200)
  const world = worldWith([{ ...door, to: toLeft }])
  const { closeReach } = CONFIG
  const right = door.x + door.width
  const bottom = door.y + door.height
  const pressAt = (place: Place, isOpen: boolean) => {
    const state = {
      ...gameOf(world, { ann: place }),
      doors: { [LEFT]: isOpen },
    }
    return openIn(frozenTick(world, state, { ann: PRESS }))
  }

  it.each<[string, Place, Place]>([
    ["below", inHall(23000, bottom + closeReach), { x: 0, y: 1 }],
    ["above", inHall(23000, door.y - closeReach), { x: 0, y: -1 }],
    ["to the left", inHall(door.x - closeReach, 21000), { x: -1, y: 0 }],
    ["to the right", inHall(right + closeReach, 21000), { x: 1, y: 0 }],
  ])("is as far %s as the config says, to close it only", (_, at, away) => {
    expect(pressAt(at, true)).toEqual([])
    const further = inHall(at.x + away.x, at.y + away.y)
    expect(pressAt(further, true)).toEqual([LEFT])
    expect(pressAt(at, false)).toEqual([])
  })
})

/** Each door of the inn from each of its two rooms. */
const DOOR_SIDES = Object.entries(innWorld.rooms).flatMap(([room, { doors }]) =>
  doors.map((door) => ({ room, door, name: `${door.id} from ${room}` })),
)

/** Where one can stand in this room, near enough to a door to close it at most. */
const spotsBy = (room: string, door: InnDoor, doors: GameState["doors"]) => {
  const { closeReach } = CONFIG
  const step = CONFIG.unitsPerTile / 4
  const spots: Place[] = []
  for (
    let x = door.x - closeReach - step;
    x <= door.x + door.width + closeReach + step;
    x += step
  )
    for (
      let y = door.y - closeReach - step;
      y <= door.y + door.height + closeReach + step;
      y += step
    ) {
      const isRoom = findRoom(innWorld, { x, y }) === room
      if (isRoom && !isStuckIn(innWorld, doors, { x, y }, CONFIG))
        spots.push({ x, y })
    }
  return spots
}

describe("closing each door of the inn", () => {
  it.each(DOOR_SIDES)("is easy to aim: $name", ({ room, door }) => {
    const { opensOn } = CONFIG.cellar
    const state = {
      ...at(gameOf(innWorld, {}), opensOn * DAY + 12 * HOUR),
      ...dusted(innWorld),
      // Its door is boarded up before, and that of the cellar stuck.
      kitchen: { opensOn: 0 },
      bar: { opensOn: 0 },
    }
    const open = { ...state, doors: { ...state.doors, [door.id]: true } }
    /** What E does, with this as the reach for closing. */
    const answerAt = (place: Place, closeReach: number) => {
      const ann = { id: "ann", place }
      const by = { ...open, players: [ann] }
      return interactionsOf(innWorld, by, ann, { ...CONFIG, closeReach })
    }
    const closes = { kind: "door", door: door.id, opens: false }
    const far = { ...closes, isFar: true }
    const isInWay = (place: Place) =>
      isInDoorway(
        door,
        {
          players: [{ id: "ann", place }],
          guests: [],
          maid: { random: 0, day: -1 },
        },
        CONFIG,
      )
    const { counter } = innWorld
    const isAtCounter = (place: Place) =>
      counter?.room === room && isWithin(place, counter.behind)
    let [before, now] = [0, 0]
    for (const spot of spotsBy(room, door, open.doors)) {
      const ordinary = answerAt(spot, 0)
      const isFree =
        !ordinary.tap && !ordinary.hold && !isInWay(spot) && !isAtCounter(spot)
      const answer = answerAt(spot, CONFIG.closeReach)
      expect(answer).toEqual(
        isFree && isNear(spot, door, CONFIG.closeReach)
          ? { tap: far, hold: null }
          : ordinary,
      )
      if (isDeepStrictEqual(ordinary.tap, closes)) before += 1
      if (isDeepStrictEqual({ ...answer.tap, isFar: true }, far)) now += 1
    }
    expect(before).toBeGreaterThan(0)
    // Most of the floor before the manager's door is behind the counter, where E
    // is only for guests and the phone.
    const isMostlyCounter =
      counter?.room === room && door.to.room === "manager-room"
    // And E is for the junk that is in reach on the floor down in the cellar.
    const isMostlyJunk = room === innWorld.cellar
    expect(now).toBeGreaterThan(
      isMostlyCounter || isMostlyJunk ? before : 1.25 * before,
    )
  })

  it("is nothing for who stands behind the counter, as all but guests", () => {
    const { room, behind } = innWorld.counter!
    const open = Object.fromEntries(
      innWorld.rooms[room].doors.map(({ id }) => [id, true]),
    )
    const taps = innWorld.rooms[room].doors
      .flatMap((door) => spotsBy(room, door, open))
      .filter((spot) => isWithin(spot, behind))
      .map((place) => {
        const state = gameOf(innWorld, { ann: place })
        const { doors } = state
        const all = { ...state, doors: { ...doors, ...open } }
        return interactionsOf(innWorld, all, all.players[0], CONFIG).tap
      })
    expect(taps).not.toEqual([])
    expect(taps.filter(Boolean)).toEqual([])
  })
})

describe("two doors in reach", () => {
  const leftDoor = { ...box(20000, 20000, 2000, 2000), to: toLeft }
  const rightDoor = { ...box(24000, 20000, 2000, 2000), to: toRight }

  it.each([
    ["the nearer", [leftDoor, rightDoor], 22999, LEFT],
    ["the nearer", [leftDoor, rightDoor], 23001, RIGHT],
    ["the nearer", [rightDoor, leftDoor], 22999, LEFT],
    ["the nearer", [rightDoor, leftDoor], 23001, RIGHT],
    ["the first listed of two as near", [leftDoor, rightDoor], 23000, LEFT],
    ["the first listed of two as near", [rightDoor, leftDoor], 23000, RIGHT],
  ])("opens %s: %#", (_, doors, x, id) => {
    const world = worldWith(doors)
    const state = gameOf(world, { ann: inHall(x, 21000) })
    const next = frozenTick(world, state, { ann: PRESS })
    expect(openIn(next)).toEqual([id])
  })
})

describe("several open doors out of ordinary reach", () => {
  const leftDoor = { ...box(20000, 20000, 2000, 2000), to: toLeft }
  const rightDoor = { ...box(26000, 20000, 2000, 2000), to: toRight }
  /** A bit nearer to the left one. */
  const below = inHall(23500, 22000 + (CONFIG.reach + CONFIG.closeReach) / 2)
  const openWith = (doors: readonly Door[], places: Record<string, Place>) => {
    const world = worldWith(doors)
    const state = gameOf(world, places)
    return {
      world,
      state: { ...state, doors: { [LEFT]: true, [RIGHT]: true } },
    }
  }

  it.each([[[leftDoor, rightDoor]], [[rightDoor, leftDoor]]])(
    "are closed one by one, the nearest first: %#",
    (doors) => {
      const { world, state } = openWith(doors, { ann: below })
      const next = frozenTick(world, state, { ann: PRESS })
      expect(openIn(next)).toEqual([RIGHT])
      expect(openIn(frozenTick(world, next, { ann: PRESS }))).toEqual([])
    },
  )

  it("are left as they are while somebody stands in the nearest", () => {
    const blocked = { ...leftDoor, doorway: leftDoor }
    const { world, state } = openWith([blocked, rightDoor], {
      ann: below,
      bob: inHall(21000, 21000),
    })
    expect(openIn(frozenTick(world, state, { ann: PRESS })).sort()).toEqual([
      RIGHT,
      LEFT,
    ])
    const free = { ...state, players: state.players.slice(0, 1) }
    expect(openIn(frozenTick(world, free, { ann: PRESS }))).toEqual([RIGHT])
  })

  it("are only those of one's own room, for each of two players", () => {
    const [anns, bobs] = ["room-3", "room-1"].map((room) => {
      const door = innWorld.rooms[room].doors.find(
        ({ to }) => to.room === "hallway",
      )!
      const off = (CONFIG.reach + CONFIG.closeReach) / 2
      return { id: door.id, place: inFrontOf(door, off) }
    })
    const state = gameOf(innWorld, { ann: anns.place, bob: bobs.place })
    const open = { [anns.id]: true, [bobs.id]: true }
    const both = { ...state, doors: { ...state.doors, ...open } }
    const next = frozenTick(innWorld, both, { ann: PRESS })
    expect(openIn(next)).toEqual([bobs.id])
    expect(openIn(frozenTick(innWorld, next, { bob: PRESS }))).toEqual([])
  })
})

describe("who opens a door", () => {
  const atDoor = markerPlace("hallway", "room-3-door")
  const atOtherDoor = markerPlace("hallway", "room-1-door")
  const inside = markerPlace("room-3", "entrance")
  const inRoom1 = markerPlace("room-1", "guest-spot")

  it.each([
    ["beside them", atDoor],
    ["at another door", atOtherDoor],
    ["in another room", inRoom1],
  ])(
    "is whoever pressed, with the other %s left as they were",
    (_, bobStart) => {
      const state = gameOf(innWorld, { ann: atDoor, bob: bobStart })
      const next = frozenTick(innWorld, state, { ann: PRESS })
      expect(openIn(next)).toEqual(["hallway/room-3"])
      expect(next.players).toBe(state.players)
    },
  )

  it.each([
    ["the same side", atDoor],
    ["both sides", inside],
  ])("is two at once from %s, who open it together", (_, bobStart) => {
    const state = gameOf(innWorld, { ann: atDoor, bob: bobStart })
    const next = frozenTick(innWorld, state, { ann: PRESS, bob: PRESS })
    expect(openIn(next)).toEqual(["hallway/room-3"])
  })

  it("ignores malformed presses and people who aren't in the game", () => {
    const state = gameOf(innWorld, { ann: atDoor, bob: inside })
    const inputs = {
      ann: { ...PRESS, interactPressed: "yes" },
      bob: { ...PRESS, moveX: 5 },
      eve: PRESS,
    } as unknown as Inputs
    const next = frozenTick(innWorld, state, inputs)
    expect(next.players).toBe(state.players)
    expect(next.doors).toBe(state.doors)
  })
})

describe("a door that someone stands in", () => {
  const atDoor = markerPlace("hallway", "room-3-door")
  const { doorway } = innWorld.rooms.hallway.doors[0]
  const half = CONFIG.playerHalfSize
  /** So far below the doorway's bottom edge, in the hallway */
  const below = (gap: number) => ({
    ...atDoor,
    y: doorway!.y + doorway!.height + gap,
  })
  const open = (state: GameState) => ({
    ...state,
    doors: { ...state.doors, "hallway/room-3": true },
  })

  it.each([
    ["in the middle of it", { ...atDoor, y: doorway!.y + 1600 }],
    ["only just in it", below(half - 1)],
    ["right against it", below(half)],
  ])("can't be closed on a player %s, and E offers nothing", (_, place) => {
    const state = open(gameOf(innWorld, { ann: atDoor, bob: place }))
    expect(
      interactionsOf(innWorld, state, state.players[0], CONFIG).tap,
    ).toBeNull()
    expect(openIn(frozenTick(innWorld, state, { ann: PRESS }))).toEqual([
      "hallway/room-3",
    ])
  })

  it("can be closed once they are out of it", () => {
    const state = open(gameOf(innWorld, { ann: atDoor, bob: below(half + 1) }))
    expect(openIn(frozenTick(innWorld, state, { ann: PRESS }))).toEqual([])
  })

  it("leaves whoever is right beside its doorway free to walk once it is closed", () => {
    const { doorway } = innWorld.rooms.hallway.doors.find(
      ({ id }) => id === "hallway/room-1",
    )!
    const { x, y, width, height } = doorway!
    const { playerHalfSize: half } = CONFIG
    // As close as one may come to a wall, and then a unit further off.
    for (const off of [0, 1]) {
      const place = { x: x + width / 2, y: y + height + half + off }
      const start = gameOf(innWorld, { ann: place })
      const open = { ...start, doors: { "hallway/room-1": true } }
      const pressed = frozenTick(innWorld, open, { ann: PRESS })
      const away = { ...NO_INPUT, moveY: 1 } as const
      const walked = frozenTick(innWorld, pressed, { ann: away })
      expect(walked.players[0].place.y).toBeGreaterThan(place.y)
      // It isn't kept open by who is further off, either.
      expect(openIn(pressed)).toEqual(off === 0 ? ["hallway/room-1"] : [])
    }
  })

  it("can't be closed on a guest either", () => {
    const state = open(gameOf(innWorld, { ann: atDoor }))
    const [guest] = busyMorning(innWorld, { seed: 1, players: [] }).guests
    const waiting = {
      ...guest,
      place: below(half - 1),
      plan: "complain" as const,
    }
    const next = frozenTick(
      innWorld,
      { ...state, guests: [waiting] },
      { ann: PRESS },
    )
    expect(openIn(next)).toEqual(["hallway/room-3"])
  })

  it("can't be closed on someone who steps into it in the same step", () => {
    const state = open(
      gameOf(innWorld, { ann: atDoor, bob: below(half + 300) }),
    )
    const next = frozenTick(innWorld, state, {
      ann: PRESS,
      bob: { ...NO_INPUT, moveY: -1 },
    })
    expect(openIn(next)).toEqual(["hallway/room-3"])
  })

  it("can always be opened", () => {
    const state = gameOf(innWorld, { ann: atDoor, bob: below(0) })
    expect(openIn(frozenTick(innWorld, state, { ann: PRESS }))).toEqual([
      "hallway/room-3",
    ])
  })
})

describe("when a door opens", () => {
  const atDoor = markerPlace("hallway", "room-3-door")
  const hold = { ...NO_INPUT, interactHeld: true }

  it("is once a press, however long it is held", () => {
    let state = gameOf(innWorld, { ann: atDoor })
    state = frozenTick(innWorld, state, { ann: PRESS })
    for (let i = 0; i < 5; i += 1) {
      expect(openIn(state)).toEqual(["hallway/room-3"])
      state = frozenTick(innWorld, state, { ann: hold })
    }
  })

  it("is on a tap that was let go before the step", () => {
    const tap = { ...NO_INPUT, interactPressed: true }
    const state = gameOf(innWorld, { ann: atDoor })
    const next = frozenTick(innWorld, state, { ann: tap })
    expect(openIn(next)).toEqual(["hallway/room-3"])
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
    const waiting = frozenTick(unmade, state, { ann: PRESS })
    expect(placesIn(waiting)).toEqual(placesIn(state))
    const next = frozenTick(unmade, waiting, { ann: NO_INPUT })
    expect(next).toStrictEqual({
      ...state,
      step: 2,
      doors: { [LEFT]: true },
    })
  })

  it("isn't by walking into it, or by holding", () => {
    const world = worldWith([{ ...box(20000, 20000, 2000, 2000), to: toLeft }])
    let state = gameOf(world, { ann: inHall(21000, 25000) })
    for (let i = 0; i < 5; i += 1) {
      state = frozenTick(world, state, { ann: { ...hold, moveY: -1 } })
    }
    expect(placesIn(state)).toEqual({ ann: inHall(21000, 22000) })
    expect(openIn(state)).toEqual([])
  })

  // Reach ends at 25200, and a step is 600.
  it("is from where the player has walked to", () => {
    const world = worldWith([{ ...box(20000, 20000, 2000, 2000), to: toLeft }])
    const state = gameOf(world, {
      ann: inHall(21000, 25800),
      bob: inHall(21000, 25200),
    })
    const next = frozenTick(world, state, {
      ann: { ...PRESS, moveY: -1 },
      bob: { ...PRESS, moveY: 1 },
    })
    // Only Ann's press opens it.
    const [ann, bob] = (["ann", "bob"] as const).map((id) =>
      openIn(
        frozenTick(world, state, {
          ann: NO_INPUT,
          bob: NO_INPUT,
          [id]: { ...PRESS, moveY: id === "ann" ? -1 : 1 },
        }),
      ),
    )
    expect([ann, bob]).toEqual([[LEFT], []])
    expect(placesIn(next)).toEqual({
      ann: inHall(21000, 25200),
      bob: inHall(21000, 25800),
    })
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
    ["room-3", roomDoor],
    ["room-1", roomDoor],
  ])("%s", (map, door) => {
    const noRack = { ...innBefore, guestRooms: {} }
    const room = noRack.rooms[map]
    const opened = areasOf(room, (x, y) => {
      // Its right and bottom edges are outside it, in no room.
      if (x === room.width || y === room.height) return null
      const state = gameOf(noRack, { ann: inRoom(map, { x, y }, noRack) })
      const next = frozenTick(noRack, state, { ann: PRESS })
      return next.doors === state.doors ? null : "door"
    })
    expect(opened).toEqual({ door })
  })
})
