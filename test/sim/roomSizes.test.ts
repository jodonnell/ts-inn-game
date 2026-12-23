import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isInReach, isWithin } from "@/src/sim/reach"
import { isStuckIn } from "@/src/sim/walking"
import {
  isOverlapping,
  type Point,
  type Rect,
  type RoomMap,
  type World,
} from "@/src/sim/world"
import { largeInn, SIZED_INNS, smallInn } from "../sizedInns"

const TILE = CONFIG.unitsPerTile
const STEP = TILE / 8

/** Everywhere anybody gets to on foot with every door open, an eighth of a tile apart */
const reachedIn = (world: World): Point[] => {
  const doors = Object.fromEntries(
    Object.values(world.rooms).flatMap((room) =>
      room.doors.map(({ id }) => [id, true]),
    ),
  )
  const seen = new Set<string>()
  const reached: Point[] = []
  const next: Point[] = [world.playerStarts[0]]
  for (let at = next.pop(); at; at = next.pop()) {
    const key = `${at.x},${at.y}`
    if (seen.has(key)) continue
    seen.add(key)
    if (isStuckIn(world, doors, at, CONFIG)) continue
    reached.push(at)
    for (const by of [STEP, -STEP])
      next.push({ x: at.x + by, y: at.y }, { x: at.x, y: at.y + by })
  }
  return reached
}

const areaOf = ({ floors }: RoomMap) =>
  floors.reduce((sum, { width, height }) => sum + width * height, 0)
const isIn = (inner: Rect, outer: Rect) =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height
const STANDARD = Object.keys(smallInn.guestRooms).filter(
  (room) => areaOf(smallInn.rooms[room]) < areaOf(largeInn.rooms[room]),
)

describe.each(SIZED_INNS)("the inn with %s", (_, world) => {
  const reached = reachedIn(world)
  const isInReachIn = (room: string, thing: Rect) =>
    reached.some(
      (at) =>
        world.rooms[room].floors.some((floor) => isWithin(at, floor)) &&
        isInReach(at, thing, CONFIG),
    )

  it.each(Object.keys(world.rooms))(
    "has every floor, marker, door, job and landing place of %s in reach on foot",
    (name) => {
      const room = world.rooms[name]
      for (const floor of room.floors)
        expect(reached.some((at) => isWithin(at, floor))).toBe(true)
      for (const [marker, { x, y }] of Object.entries(room.markers))
        expect(
          reached.some(
            (at) => Math.max(Math.abs(at.x - x), Math.abs(at.y - y)) <= STEP,
          ),
          marker,
        ).toBe(true)
      const things: Rect[] = [
        ...[...room.doors, ...room.fixtures],
        ...room.litter.flatMap((thing) =>
          [thing, ...(thing.landsAt ?? [])].map((at) => ({ ...thing, ...at })),
        ),
        ...[room.bin, room.rail, room.can, room.dumpster].flatMap(
          (each) => each ?? [],
        ),
        ...room.furniture.filter(({ kind }) =>
          ["wardrobe", "writing-desk", "linens"].includes(kind),
        ),
        ...(world.guestRooms[name]?.leak
          ? [world.guestRooms[name].leak.puddle]
          : []),
      ]
      for (const thing of things)
        expect(isInReachIn(name, thing), JSON.stringify(thing)).toBe(true)
    },
  )

  it("has every seat in reach on foot", () => {
    for (const { beside } of world.seats)
      expect(
        reached.some(
          (at) =>
            Math.max(Math.abs(at.x - beside.x), Math.abs(at.y - beside.y)) <=
            STEP,
        ),
      ).toBe(true)
  })

  it.each(Object.keys(world.guestRooms))(
    "has both sides of the bed of %s free, by its foot",
    (name) => {
      const [bed] = world.rooms[name].fixtures
      const off = CONFIG.playerHalfSize + 1
      for (const x of [bed.x - off, bed.x + bed.width + off])
        expect(
          reached.some(
            (at) =>
              Math.abs(at.x - x) <= STEP &&
              Math.abs(at.y - bed.y - bed.height) <= STEP,
          ),
        ).toBe(true)
    },
  )
})

describe("the inn as it is now", () => {
  it("has small standard rooms, and a large master bedroom", () => {
    expect(innWorld).toEqual(smallInn)
  })
})

describe("a standard room that is small", () => {
  it("is each but the master bedroom, and about a quarter smaller", () => {
    expect(STANDARD).toEqual(
      Object.keys(CONFIG.roomPrices).filter(
        (room) =>
          CONFIG.roomPrices[room] <
          Math.max(...Object.values(CONFIG.roomPrices)),
      ),
    )
    for (const name of STANDARD) {
      const share = areaOf(smallInn.rooms[name]) / areaOf(largeInn.rooms[name])
      expect(share, name).toBeGreaterThan(0.67)
      expect(share, name).toBeLessThan(0.8)
    }
  })

  it.each(SIZED_INNS)(
    "leaves all but the inside of those rooms where it is, with %s",
    (_, world) => {
      const others = ({ rooms }: World) =>
        Object.entries(rooms).filter(([name]) => !STANDARD.includes(name))
      expect(others(world)).toEqual(others(largeInn))
      for (const name of STANDARD) {
        const [room, large] = [world, largeInn].map(({ rooms }) => rooms[name])
        const { x, y, doors } = large
        expect(room).toMatchObject({ x, y })
        expect(room.doors).toEqual(doors)
        const [here, there] = [world, largeInn].map(
          ({ guestRooms }) => guestRooms[name],
        )
        for (const each of [
          ...(["hallwayEntrance", "interiorEntrance"] as const),
          ...(["keySlot", "bathroom", "sleepers"] as const),
        ])
          expect(here[each]).toEqual(there[each])
      }
      // An empty object matches any: these two are compared above
      expect(largeInn).toMatchObject({ ...world, rooms: {}, guestRooms: {} })
    },
  )

  it.each(STANDARD)(
    "has nothing in the unused part of the plot of %s",
    (name) => {
      const room = smallInn.rooms[name]
      const [floor] = room.floors
      const [plot] = largeInn.rooms[name].floors
      const unused = {
        ...plot,
        x: floor.x + floor.width,
        width: plot.x + plot.width - floor.x - floor.width,
      }
      expect(unused.width).toBeGreaterThan(TILE)
      // Not even another room, but for the wall between
      const { x, width } = unused
      const past = { ...unused, x: x + TILE, width: width - TILE }
      for (const [other, { floors, walls }] of Object.entries(smallInn.rooms))
        for (const each of [...floors, ...walls])
          expect(isOverlapping(each, past), other).toBe(false)
      const { furniture, fixtures, litter, scenery } = room
      for (const each of [
        ...[...furniture, ...fixtures, ...scenery.rugs, ...scenery.standing],
        ...litter.flatMap((thing) =>
          [thing, ...(thing.landsAt ?? [])].map((at) => ({ ...thing, ...at })),
        ),
      ])
        expect(isIn(each, floor), JSON.stringify(each)).toBe(true)
      for (const at of reachedIn(smallInn))
        expect(isWithin(at, unused)).toBe(false)
    },
  )
})
