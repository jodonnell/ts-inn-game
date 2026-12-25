import { describe, expect, it } from "vitest"
import { CONFIG } from "@/src/sim/config"
import { isInReach } from "@/src/sim/reach"
import { innWorld as inn } from "@/src/sim/rooms"
import { isStuckIn } from "@/src/sim/walking"
import { middleOf, roomAt } from "@/src/sim/world"
import { walkwaysOf } from "./walkways"

const ways = walkwaysOf(inn, CONFIG)
const start = ways.spotAt(inn.playerStarts[0])
const allOpen = Object.fromEntries(
  Object.values(inn.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, true] as const),
  ),
)

describe("the ways of a person through the inn", () => {
  it("only lead where somebody can stand", () => {
    const stuck = ways.places.filter((at) =>
      isStuckIn(inn, allOpen, at, CONFIG),
    )
    expect(stuck).toEqual([])
  })

  it("lead to all that there is to use", () => {
    const { reached } = ways.from(start, () => false)
    const { phone, fuseBox, guestRooms, rooms } = inn
    const toTap = ["linens", "towels", "washer", "dryer", "bed", "wardrobe"]
    const others = [
      phone!,
      fuseBox!,
      ...Object.values(guestRooms).map(({ keySlot }) => keySlot),
      ...Object.values(rooms).flatMap(({ furniture }) =>
        furniture.filter(({ kind }) => toTap.includes(kind)),
      ),
    ].map((thing) => ({ room: roomAt(inn, middleOf(thing)), thing }))
    const parts = Object.entries(rooms).flatMap(([room, each]) =>
      [
        ...[each.fixtures, each.litter, each.doors].flat(),
        ...[each.webs ?? [], each.boards ?? []].flat(),
        ...[each.bin, each.rail, each.can, each.dumpster].flatMap(
          (one) => one ?? [],
        ),
      ].map((thing) => ({ room, thing })),
    )
    const things = [...parts, ...others]
    const out = things.filter(
      ({ room, thing }) =>
        !reached.some(
          (spot) =>
            roomAt(inn, ways.places[spot]) === room &&
            isInReach(ways.places[spot], thing, CONFIG),
        ),
    )
    expect(things.length).toBeGreaterThan(0)
    expect(out).toEqual([])
  })

  it("need a door only where nobody can stand while it is shut", () => {
    const wrong = ways.places.filter((at, spot) => {
      const id = ways.doors[spot]
      const shut = { ...allOpen, ...(id !== undefined && { [id]: false }) }
      return id !== undefined && !isStuckIn(inn, shut, at, CONFIG)
    })
    expect(wrong).toEqual([])
  })

  it("lead on by the doors that are told of, and not through others", () => {
    const [name] = Object.keys(inn.guestRooms)
    const door = inn.rooms.hallway.doors.find(({ to }) => to.room === name)!
    const bed = middleOf(inn.rooms[name].floors[0])
    const isIn = (spot: number) =>
      roomAt(inn, ways.places[spot]) === name &&
      Math.hypot(ways.places[spot].x - bed.x, ways.places[spot].y - bed.y) <
        2 * CONFIG.unitsPerTile
    const open = ways.from(start, () => false, isIn)
    expect(open.end).toBeDefined()
    const way = open.wayTo(open.end!)
    expect(way.some((spot) => ways.doors[spot] === door.id)).toBe(true)
    const shut = ways.from(start, (id) => id === door.id, isIn)
    expect(shut.end).toBeUndefined()
  })
})
