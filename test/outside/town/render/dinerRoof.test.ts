import { describe, expect, it } from "vitest"
import { layOnDiner } from "@/src/outside/town/render/dinerRoof"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason, MOST_GLOW } from "@/src/outside/town/render/mason"
import { planOf } from "@/src/outside/town/sim/map/plans"

const diner = planOf().houses.find(({ id }) => id === "diner")!
const part = 7
const m = createMason()
layOnDiner({ m }, diner, part)
const { position, kind, tint } = m.finish()!.attributes
const corners = Array.from({ length: position.count }, (_, i) => ({
  ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
  ...{ part: kind.getZ(i), layer: kind.getX(i) },
  glow: tint.getW(i) * MOST_GLOW,
}))
const roof = HOUSE_LOOKS.diner.floors[0]

describe("the roof of the diner", () => {
  it("has all that lies on it between its edges, and going away with it", () => {
    expect(corners.length).toBeGreaterThan(1000)
    for (const corner of corners) {
      expect(corner.part).toBe(part)
      expect(corner.y).toBeGreaterThan(roof - 0.03)
      expect(corner.x).toBeGreaterThan(diner.x)
      expect(corner.x).toBeLessThan(diner.x + diner.width)
      expect(corner.z).toBeGreaterThan(diner.y)
      expect(corner.z).toBeLessThan(diner.y + diner.depth)
    }
  })

  it("has something small on every hand's breadth of it", () => {
    // In each of its squares, not only the strips that it is covered with
    const size = 3
    for (let x = diner.x; x + size <= diner.x + diner.width; x += size)
      for (let z = diner.y; z + size <= diner.y + diner.depth; z += size) {
        const own = corners.filter(
          (each) =>
            each.y > roof + 0.025 &&
            [
              each.x >= x,
              each.x < x + size,
              each.z >= z,
              each.z < z + size,
            ].every(Boolean),
        )
        expect(own.length, `at ${x}, ${z}`).toBeGreaterThan(20)
      }
  })

  it("takes the light of the neon along its edge, and is dark in its middle", () => {
    const front = diner.y + diner.depth
    // At its west end, where no light comes up from below
    const floor = corners.filter(
      ({ x, y }) => y < roof + 0.025 && x < diner.x + 3,
    )
    const glowAt = (from: number, to: number) => {
      const own = floor.filter(({ z }) => front - z >= from && front - z < to)
      return own.reduce((sum, { glow }) => sum + glow, 0) / own.length
    }
    expect(glowAt(0, 0.6)).toBeGreaterThan(4 * glowAt(4, 6))
  })
})
