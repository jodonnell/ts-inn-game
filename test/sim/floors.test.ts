import { describe, expect, it } from "vitest"
import { bedOf } from "@/src/sim/beds"
import { buildWorld } from "@/src/sim/buildWorld"
import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { doorTowards, roomsInView } from "@/src/sim/doors"
import { roomsToGiveIn } from "@/src/sim/openRooms"
import { innPlanWith, innWorld, WINGS } from "@/src/sim/rooms"
import { sizeOfRoom } from "@/src/sim/roomSizes"
import { nextWing } from "@/src/sim/shop"
import { lengthOfWay } from "@/src/sim/strolling"
import { minutesToWalk } from "@/src/sim/ways"
import { worldOf } from "@/src/sim/wings"
import { interactionsOf } from "@/src/sim/interaction"
import { isStuckIn } from "@/src/sim/walking"
import { distance, middleOf, roomAt } from "@/src/sim/world"
import { DAY_OPENED, grownInn, grownState, innWithWing, WING } from "./grownInn"
import { FLOOR, floor, stairsUpIn, tallInn, tallState } from "./tallInn"

/*
 * The first floor above, over the first wing. It is one more of `WINGS`, and so all that
 * wings.test.ts has of a wing holds for it too: here is what a floor has besides.
 */

describe("the floor above before it is open", () => {
  it("is for sale once the wing under it is open, and not before", () => {
    expect(FLOOR).not.toBe(WING)
    expect(nextWing(innWorld, {})).toBe(WING)
    const building = { wings: { [WING]: { opensOn: DAY_OPENED + 1 } } }
    expect(nextWing(innWorld, building)).toBeNull()
    expect(nextWing(grownInn, grownState)).toBe(FLOOR)
  })

  it("isn't there, nor any stairs", () => {
    for (const room of [floor.hallway, ...floor.guestRooms])
      expect(grownInn.rooms).not.toHaveProperty([room])
    expect(stairsUpIn(grownInn)).toEqual([])
  })

  it("can't be had without that wing", () => {
    const { [FLOOR]: open } = tallState.wings!
    const alone = { ...tallState, wings: { [FLOOR]: open } }
    expect(stateOf(alone, innWorld)).toBeNull()
    const before = innWithWing(DAY_OPENED, null)
    const bought = { [FLOOR]: { opensOn: DAY_OPENED + 1 } }
    expect(stateOf(before, innWorld)).toBe(before)
    expect(stateOf({ ...before, wings: bought }, innWorld)).toBeNull()
  })
})

describe("the floor above", () => {
  it("has its guest rooms off a hallway of its own, up the stairs", () => {
    expect(stateOf(tallState, innWorld)).toBe(tallState)
    expect(worldOf(innWorld, tallState)).toBe(tallInn)
    const [{ stairs, lower, upper }, ...more] = stairsUpIn(tallInn)
    expect(more).toEqual([])
    const under = tallInn.wings![WING].hallway
    expect(tallInn.rooms[lower].doors.map(({ to }) => to.room)).toEqual([under])
    expect(tallInn.rooms[upper].doors.map(({ to }) => to.room)).toEqual([
      floor.hallway,
    ])
    for (const room of floor.guestRooms) {
      const { hallwayEntrance, bathroom } = tallInn.guestRooms[room]
      expect(roomAt(tallInn, hallwayEntrance)).toBe(floor.hallway)
      expect(tallInn.rooms).toHaveProperty([bathroom!])
      expect(doorTowards(tallInn, lower, [room])).toBe(stairs.id)
    }
  })

  it("has its stairs in sight from both hallways, by an arch", () => {
    const [{ lower, upper }] = stairsUpIn(tallInn)
    const under = tallInn.wings![WING].hallway
    expect(roomsInView(tallInn, tallState.doors, under)).toContain(lower)
    expect(roomsInView(tallInn, tallState.doors, floor.hallway)).toContain(
      upper,
    )
  })

  it("is far off on the map, but not to walk to", () => {
    const { desk } = tallInn
    const rooms = Object.values(tallInn.guestRooms)
    const wayTo = (goal: (typeof rooms)[number]) =>
      lengthOfWay(
        tallInn,
        { place: desk, through: undefined },
        goal.guestDestination,
        CONFIG,
      )
    const ways = rooms.map(wayTo)
    expect(ways.every(Number.isFinite)).toBe(true)
    const [room] = floor.guestRooms
    const upstairs = tallInn.guestRooms[room]
    expect(wayTo(upstairs)).toBeLessThan(
      distance(desk, upstairs.guestDestination),
    )
  })

  it("has a place by the wall for each of its keys, from where one can take it", () => {
    const [{ x, y, height }] =
      tallInn.rooms[roomAt(tallInn, tallInn.desk)].floors
    // A little off the walls, so that one needn't squeeze into the corner
    const clear = CONFIG.playerHalfSize + CONFIG.unitsPerTile / 5
    const state = { ...tallState, closedRooms: [] }
    for (const room of floor.guestRooms) {
      const { keySlot } = tallInn.guestRooms[room]
      const place = {
        x: x + clear,
        y: Math.min(middleOf(keySlot).y, y + height - clear),
      }
      expect(isStuckIn(tallInn, state.doors, place, CONFIG), room).toBe(false)
      const ann = { id: "ann", place }
      const { tap } = interactionsOf(
        ...([tallInn, { ...state, players: [ann] }, ann, CONFIG] as const),
      )
      expect(tap).toEqual({ kind: "takeKey", room })
    }
  })

  it("numbers its rooms by the floor, three open and filthy, and two boarded up", () => {
    const labels = floor.guestRooms.map(
      (room) => tallInn.guestRooms[room].keySlot.label,
    )
    expect(labels).toEqual(["201", "202", "203", "204", "205"])
    expect(floor.boardedUp).toEqual(["room-204", "room-205"])
    const open = floor.guestRooms.filter(
      (room) => !floor.boardedUp.includes(room),
    )
    expect(roomsToGiveIn(tallInn, tallState)).toEqual(
      expect.arrayContaining(open),
    )
    for (const room of floor.guestRooms)
      expect(tallState.fixtures[bedOf(tallInn, room)!.id].done).toBe(
        !open.includes(room),
      )
  })

  it("leaves what there was as it was, but for the arch", () => {
    const [{ lower }] = stairsUpIn(tallInn)
    for (const [name, room] of Object.entries(grownInn.rooms)) {
      const now = tallInn.rooms[name]
      expect({ ...now, doors: [] }.floors).toEqual(room.floors)
      expect(now.furniture).toEqual(room.furniture)
      expect(now.doors.filter(({ to }) => to.room !== lower)).toEqual(
        room.doors,
      )
    }
  })
})

describe("a floor more", () => {
  const TOP = "one-more"
  const plans = {
    ...WINGS,
    [TOP]: {
      ...WINGS[FLOOR],
      ...{ hallway: "top-hallway", over: FLOOR },
      rooms: [{ number: 301, side: "behind" as const }],
    },
  }
  const built = buildWorld(
    innPlanWith(sizeOfRoom, [WING, FLOOR, TOP], plans),
    { ...CONFIG, roomPrices: { ...CONFIG.roomPrices, "room-301": 60 } },
    innWorld,
  )

  it("is one more entry, whose stairs go on from those of the floor below", () => {
    const flights = stairsUpIn(built)
    expect(flights).toHaveLength(2)
    expect(flights[1].lower).toBe(flights[0].upper)
    const way = lengthOfWay(
      built,
      { place: built.desk, through: undefined },
      built.guestRooms["room-301"].guestDestination,
      CONFIG,
    )
    expect(way).toBeLessThan(Infinity)
  })

  it("is for sale once the floor under it is open", () => {
    const world = buildWorld(
      innPlanWith(sizeOfRoom, [WING, FLOOR], plans),
      CONFIG,
      innWorld,
    )
    expect(nextWing(world, tallState)).toBe(TOP)
    const { [WING]: wing } = tallState.wings!
    const none = buildWorld(innPlanWith(sizeOfRoom, [WING], plans))
    const isBuilding = { [WING]: wing, [FLOOR]: { opensOn: DAY_OPENED + 1 } }
    expect(nextWing(none, { wings: isBuilding })).toBeNull()
  })
})

describe("how long it takes to walk", () => {
  const { desk, guestRooms } = tallInn
  const bedOn = (room: string) => guestRooms[room].guestDestination

  it("is about as long as the way over the stairs is", () => {
    for (const room of floor.guestRooms) {
      const from = bedOn(room)
      const far = lengthOfWay(tallInn, { place: from }, desk, CONFIG)
      const { riseSteps, guestSpeed, stepsPerDay } = CONFIG
      const steps = riseSteps + far / guestSpeed
      const minutes = (steps * 24 * 60) / stepsPerDay
      const guess = minutesToWalk(tallInn, from, desk, CONFIG)
      expect(guess).toBeGreaterThan(minutes * 0.8)
      expect(guess).toBeLessThan(minutes * 1.5)
      expect(minutesToWalk(tallInn, desk, from, CONFIG)).toBe(guess)
    }
  })

  it("is as it was without stairs on the way", () => {
    for (const room of Object.keys(grownInn.guestRooms))
      expect(minutesToWalk(tallInn, bedOn(room), desk, CONFIG)).toBe(
        minutesToWalk(grownInn, bedOn(room), desk, CONFIG),
      )
  })
})
