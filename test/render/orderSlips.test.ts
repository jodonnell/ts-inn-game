import { describe, expect, it } from "vitest"
import { Box3, Color, type Mesh } from "three"
import { slipsOf } from "@/src/render/orderSlips"
import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { COURSES, FILLINGS } from "@/src/sim/recipes"
import type { Breakfast, Dish, Filling, Guest } from "@/src/sim/state"
import { quietInn as world } from "../quietInn"
import { builtOnce, cornerOf, find, game, guestAt } from "./shownInn"
import { still } from "./still"

/*
 * The slips of paper on the wall of the kitchen that say who wants what for breakfast, and
 * by when: see src/render/orderSlips.ts.
 */

const DAY = 24 * 60
const kitchen = world.rooms[world.kitchen!]
const { entrance } = kitchen.markers
const rooms = Object.keys(world.guestRooms)
const inn = builtOnce()

const ordered = (breakfasts: readonly Breakfast[]): Guest[] =>
  breakfasts.map((breakfast, i) => ({
    ...guestAt(entrance),
    ...{ id: `eater ${i}`, room: rooms[i % rooms.length], breakfast },
  }))
/** So many of them, each a quarter of an hour after the one before. */
const many = (count: number) =>
  ordered(
    Array.from({ length: count }, (_, i) => ({
      what: (["toast", "eggs", "both"] as const)[i % 3],
      by: DAY + 7 * 60 + 15 * i,
    })),
  )
const stateWith = (guests: readonly Guest[], minutes = DAY + 6.5 * 60) =>
  game(
    { ann: entrance },
    {
      guests,
      kitchen: { opensOn: 0 },
      step: stepsIn(minutes - CONFIG.startMinute, CONFIG),
    },
  )

describe("the slips for breakfast", () => {
  it("say the room, the dish and the time of each, what is due first ahead", () => {
    const guests = ordered([
      { what: "both", by: DAY + 9 * 60 },
      { what: "eggs", by: DAY + 7 * 60 + 15 },
    ])
    const slips = slipsOf(world, stateWith(guests), CONFIG)
    const labelOf = (i: number) => world.guestRooms[rooms[i]].keySlot.label
    expect(slips).toMatchObject([
      {
        number: labelOf(1),
        order: { what: "eggs" },
        time: "7:15",
        isLate: false,
      },
      {
        number: labelOf(0),
        order: { what: "both" },
        time: "9:00",
        isLate: false,
      },
    ])
    const later = slipsOf(world, stateWith(guests, DAY + 7 * 60 + 20), CONFIG)
    expect(later.map(({ isLate }) => isLate)).toEqual([true, false])
    // Once it was served, or given up on, there is no order.
    expect(slipsOf(world, stateWith([guestAt(entrance)]), CONFIG)).toEqual([])
  })

  it("hang apart from each other, over the counters, as large as there is room for", () => {
    const sizes = [1, 4, 8, 14, 24, 40].map((count) => {
      const slips = slipsOf(world, stateWith(many(count)), CONFIG)
      expect(slips).toHaveLength(count)
      slips.forEach((one, i) =>
        slips.slice(i + 1).forEach((other) => {
          const isApart =
            Math.abs(one.x - other.x) >= (one.width + other.width) / 2 ||
            Math.abs(one.up - other.up) >= (one.height + other.height) / 2
          expect(isApart).toBe(true)
        }),
      )
      return Math.min(slips[0].width, slips[0].height)
    })
    expect(sizes).toEqual(sizes.toSorted((one, other) => other - one))
    expect(sizes[0]).toBeGreaterThan(0.5)
    // In a usual window a tile is 60 px, and heights on a wall are seen a bit smaller. The
    // figures of the interface are as small as this too.
    expect(0.87 * 60 * sizes[3]).toBeGreaterThan(16)
  })

  it("are on the wall in the picture, between its door and its ends", () => {
    const { scene, show } = inn()
    show(still(stateWith(many(14))), "ann")
    const mesh = find(scene, "order slips") as Mesh
    expect(mesh.visible).toBe(true)
    const { geometry } = mesh
    const places = geometry.getAttribute("position")
    const { count } = geometry.drawRange
    expect(count).toBeGreaterThan(0)
    const door = kitchen.doors[0]
    const tiles = (units: number) => units / CONFIG.unitsPerTile
    const [from, to] = [door.x - kitchen.x, door.x + door.width - kitchen.x]
    const box = new Box3()
    const corner = cornerOf(world.kitchen!)
    for (let i = 0; i < count; i += 1) {
      const x = places.getX(i) + mesh.position.x - corner.x
      expect(x < tiles(from) || x > tiles(to)).toBe(true)
      box.min.y = Math.min(box.min.y, places.getY(i))
      box.max.y = Math.max(box.max.y, places.getY(i))
    }
    expect(box.min.y).toBeGreaterThan(1)
    expect(box.max.y).toBeLessThan(2)
    show(still(stateWith([])), "ann")
    expect(mesh.visible).toBe(false)
  })

  it("draw each dish in colours of its own, also beside others", () => {
    const { scene, show } = inn()
    const colorsOf = (what: Dish, fillings?: readonly Filling[]) => {
      const order = { what, by: DAY + 9 * 60, ...(fillings && { fillings }) }
      show(still(stateWith(ordered([order]))), "ann")
      const { geometry } = find(scene, "order slips") as Mesh
      const colors = geometry.getAttribute("color")
      const color = new Color()
      return new Set(
        Array.from({ length: geometry.drawRange.count }, (_, i) =>
          color.fromBufferAttribute(colors, i).getHex(),
        ),
      )
    }
    const all = colorsOf(COURSES)
    for (const course of COURSES) {
      const others = colorsOf(COURSES.filter((other) => other !== course))
      const own = colorsOf([course]).difference(others)
      expect(own.size, course).toBeGreaterThan(0)
      expect(own.isSubsetOf(all), course).toBe(true)
    }
    // And each thing in a sandwich
    const full = colorsOf(["sandwich"], FILLINGS)
    for (const each of FILLINGS) {
      const others = FILLINGS.filter((other) => other !== each)
      expect(colorsOf(["sandwich"], others).size).toBe(full.size - 1)
    }
  })

  it("are red once they are late", () => {
    const { scene, show } = inn()
    const redness = (minutes: number) => {
      show(still(stateWith(many(1), minutes)), "ann")
      const { geometry } = find(scene, "order slips") as Mesh
      const colors = geometry.getAttribute("color")
      const color = new Color().fromBufferAttribute(colors, 0)
      return color.r - color.g
    }
    expect(redness(DAY + 6.9 * 60)).toBeLessThan(0.2)
    expect(redness(DAY + 7.1 * 60)).toBeGreaterThan(0.4)
  })
})
