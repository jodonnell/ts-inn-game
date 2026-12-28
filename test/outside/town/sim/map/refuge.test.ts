import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { drawLies } from "@/src/outside/town/sim/drawn"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Rect } from "@/src/shared/sim/places"

const map = mapOf("refuge")
const diner = map.buildings.find(({ id }) => id === "diner")!

const isIn = (
  { x, y, width, height }: Rect,
  at: Readonly<{ x: number; y: number }>,
) => at.x >= x && at.x <= x + width && at.y >= y && at.y <= y + height

describe("the town of those who live in the diner", () => {
  it("leads home through the front door of the diner, and nowhere else into it", () => {
    expect(diner.doorways).toHaveLength(1)
    const { door } = map.home
    const middle = { x: door.x + door.width / 2, y: door.y + door.height / 2 }
    expect(isIn(diner.doorways[0], middle)).toBe(true)
  })

  it("has everybody set out from before that door, outside", () => {
    for (const start of map.home.starts) {
      expect(isIn(diner.area, start)).toBe(false)
      expect(farBetween(start, map.home.door)).toBeLessThan(4 * 3200)
    }
  })

  it("has nobody in there who hunts, and nothing to search", () => {
    expect(map.dens.filter((den) => isIn(diner.area, den))).toEqual([])
    expect(map.spots.filter((spot) => isIn(diner.area, spot))).toEqual([])
    // It is as full of both elsewhere as ever.
    expect(map.dens.length).toBeGreaterThan(5)
    expect(map.spots.length).toBeGreaterThan(20)
  })

  it("has medicine in the ambulance on every night", () => {
    const ambulance = map.spots.find(({ kind }) => kind === "ambulance")!
    for (let seed = 0; seed < 20; seed += 1)
      expect(drawLies(map, seed)[ambulance.id]).toContain("medicine")
  })
})
