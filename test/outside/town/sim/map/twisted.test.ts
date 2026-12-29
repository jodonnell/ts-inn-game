import { describe, expect, it } from "vitest"
import { isMapId } from "@/src/outside/combat/sim/yard/arena"
import { meets } from "@/src/outside/combat/sim/yard/geometry"
import {
  BLOCKS,
  blockAt,
  CROSSINGS,
  FIRST_SLOTS,
  partOf,
  slotOf,
  slotsIn,
  SLOTS,
  toWorld,
  twistedId,
  worldAreas,
} from "@/src/outside/town/sim/map/twisted"
import { reachableIn, SQUARE } from "@/src/outside/town/sim/reachable"
import { mapOf, playedTownOf } from "@/src/outside/town/sim/theMap"
import { middleOf } from "@/src/shared/sim/places"

const first = twistedId(FIRST_SLOTS)
/** Each in the same half of another slot, if it has only half of one. */
const other = twistedId(
  FIRST_SLOTS.map((part) => partOf((slotOf(part) + 4) % SLOTS, part % 3)),
)
const diner = BLOCKS.findIndex(({ id }) => id === "diner")

describe("the town whose places change theirs", () => {
  it("says by its id where each of them is", () => {
    expect(slotsIn(other)).toHaveLength(BLOCKS.length)
    expect(slotsIn(other)).not.toEqual(FIRST_SLOTS)
    expect(isMapId(other)).toBe(true)
    const digits = other.slice("twisted ".length)
    // Two in one place, one too few, and a place that there isn't
    for (const wrong of [
      digits[1] + digits.slice(1),
      digits.slice(1),
      `z${digits.slice(1)}`,
    ])
      expect(isMapId(`twisted ${wrong}`)).toBe(false)
    expect(isMapId("twisted")).toBe(false)
    expect(isMapId("refuge")).toBe(true)
  })

  it("has many of them, of which the small ones share a slot", () => {
    expect(BLOCKS.length).toBeGreaterThanOrEqual(12)
    expect(BLOCKS.length).toBeGreaterThan(SLOTS)
    for (const id of [first, other]) {
      const parts = slotsIn(id)
      const whole = parts.filter((part) => part % 3 === 0).map(slotOf)
      const halves = parts.filter((part) => part % 3 !== 0).map(slotOf)
      expect(new Set(parts).size).toBe(BLOCKS.length)
      expect(halves.filter((slot) => whole.includes(slot))).toEqual([])
    }
  })

  it("has something to come by beside the ways, also to search", () => {
    const { spots, things } = mapOf(first)
    const between = things.filter(
      (each) =>
        !["pine", "woods", "streetlight", "wall"].includes(each.kind) &&
        blockAt(first, middleOf(each)) < 0,
    )
    expect(new Set(between.map(({ kind }) => kind)).size).toBeGreaterThan(10)
    const found = spots.filter((spot) => blockAt(first, middleOf(spot)) < 0)
    expect(found.length).toBeGreaterThan(8)
    // It is there wherever the places are.
    const is = new Set(mapOf(other).spots.map(({ id }) => id))
    for (const { id } of found) expect(is.has(id)).toBe(true)
  })

  it("has none of them over another, in any slot", () => {
    for (const id of [first, other]) {
      const areas = worldAreas(id)
      expect(areas).toHaveLength(BLOCKS.length)
      areas.forEach((one, i) =>
        areas.slice(i + 1).forEach((each) => {
          const isApart =
            one.x + one.width < each.x ||
            each.x + each.width < one.x ||
            one.y + one.height < each.y ||
            each.y + each.height < one.y
          expect(isApart).toBe(true)
        }),
      )
    }
  })

  it("takes along all that is in them: the house, its doors and the way home", () => {
    const [before, after] = [mapOf(first), mapOf(other)]
    const [from, to] = [worldAreas(first)[diner], worldAreas(other)[diner]]
    const by = { x: to.x - from.x, y: to.y - from.y }
    expect(by).not.toEqual({ x: 0, y: 0 })
    const houseIn = ({ buildings }: typeof before) =>
      buildings.find(({ id }) => id === "diner")!
    const [was, is] = [houseIn(before), houseIn(after)]
    expect(is.area).toEqual({
      ...{ ...was.area, x: was.area.x + by.x, y: was.area.y + by.y },
    })
    expect(is.doorways[0].x - was.doorways[0].x).toBe(by.x)
    expect(after.home.door.y - before.home.door.y).toBe(by.y)
    expect(blockAt(other, middleOf(after.home.door))).toBe(diner)
  })

  it("keeps the ids of what can be searched, for it to stay searched", () => {
    const idsOf = (id: typeof first) => mapOf(id).spots.map((spot) => spot.id)
    expect(idsOf(other)).toEqual(idsOf(first))
    expect(idsOf(first).length).toBeGreaterThan(10)
  })

  it("is one town to draw, however they lie", () => {
    expect(playedTownOf(other)).toBe(playedTownOf(first))
  })

  it("lets one get from home to each of them, and along all ways between", () => {
    for (const id of [first, other]) {
      const map = mapOf(id)
      const all = reachableIn(map)
      const isReached = (x: number, y: number) =>
        all.some((at) => Math.hypot(at.x - x, at.y - y) < 1.5 * SQUARE)
      BLOCKS.forEach(({ enter }, i) => {
        const { x, y } = toWorld(id, i, enter)
        expect([id, BLOCKS[i].id, isReached(x, y)]).toEqual([
          ...[id, BLOCKS[i].id, true],
        ])
      })
      for (const { x, y } of CROSSINGS) expect(isReached(x, y)).toBe(true)
    }
  })

  it("has nothing stand on its ways, wherever the places are", () => {
    for (const id of [first, other]) {
      const { things } = mapOf(id)
      const rows = new Map<number, number[]>()
      for (const { x, y } of CROSSINGS) rows.set(y, [...(rows.get(y) ?? []), x])
      for (const [y, all] of rows)
        expect(
          meets(
            ...([
              { x: Math.min(...all), y },
              { x: Math.max(...all), y },
            ] as const),
            ...([things, 1000] as const),
          ),
        ).toBeNull()
    }
  })
})
