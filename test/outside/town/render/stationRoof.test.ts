import { describe, expect, it } from "vitest"
import { edgeCanopy, layOnCanopy } from "@/src/outside/town/render/canopyRoof"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import {
  createMason,
  type Mason,
  MOST_GLOW,
} from "@/src/outside/town/render/mason"
import { layOnStation } from "@/src/outside/town/render/stationRoof"
import type { Piece } from "@/src/outside/town/sim/map/kinds"
import { planOf } from "@/src/outside/town/sim/map/plans"

const part = 7
const { houses } = planOf()
const built = (
  id: "gasStation" | "canopy",
  make: (tools: { m: Mason }, house: Piece, part: number) => void,
) => {
  const house = houses.find((each) => each.id === id)!
  const m = createMason()
  make({ m }, house, part)
  const { position, kind, tint } = m.finish()!.attributes
  const corners = Array.from({ length: position.count }, (_, i) => ({
    ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
    ...{ part: kind.getZ(i), glow: tint.getW(i) * MOST_GLOW },
    layer: kind.getX(i),
  }))
  return { house, corners, top: HOUSE_LOOKS[id].floors[0] }
}

describe.each([
  ["gasStation", layOnStation],
  ["canopy", layOnCanopy],
] as const)("the roof of the %s", (id, make) => {
  const { house, corners, top } = built(id, make)

  it("has all that lies on it between its edges, and going away with it", () => {
    for (const { x, y, z, part: own } of corners) {
      expect(own).toBe(part)
      expect(y).toBeGreaterThan(top - 0.03)
      expect(x).toBeGreaterThan(house.x)
      expect(x).toBeLessThan(house.x + house.width)
      expect(z).toBeGreaterThan(house.y)
      expect(z).toBeLessThan(house.y + house.depth)
    }
  })

  it("has no part of it empty", () => {
    const size = 2.3
    for (let x = house.x; x + size <= house.x + house.width; x += size)
      for (let z = house.y; z + size <= house.y + house.depth; z += size)
        expect(
          corners.filter(
            (each) =>
              each.x >= x &&
              each.x < x + size &&
              each.z >= z &&
              each.z < z + size,
          ).length,
          `at ${x}, ${z}`,
        ).toBeGreaterThan(60)
  })
})

describe("the edge of the canopy", () => {
  const { house, corners, top } = built("canopy", edgeCanopy)
  const [right, front] = [house.x + house.width, house.y + house.depth]

  it("is on its two sides that are seen, high over whoever drives in, and goes away with it", () => {
    for (const { x, y, z, part: own } of corners) {
      expect(own).toBe(part)
      expect(y).toBeGreaterThan(top - 0.4)
      expect(Math.max(x - right, z - front)).toBeGreaterThan(-0.1)
      expect(Math.max(x - right, z - front)).toBeLessThan(0.35)
    }
  })

  it("has a lamp every few steps, all along", () => {
    const lit = corners.filter(({ glow }) => glow > 0.8)
    for (let x = house.x; x + 3 <= right; x += 3)
      expect(
        lit.some((each) => each.z > front && each.x >= x && each.x < x + 3),
      ).toBe(true)
    for (let z = house.y; z + 3 <= front; z += 3)
      expect(
        lit.some((each) => each.x > right && each.z >= z && each.z < z + 3),
      ).toBe(true)
  })
})
