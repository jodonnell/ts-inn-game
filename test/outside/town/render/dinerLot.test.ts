import { describe, expect, it } from "vitest"
import { layOnLot, WHEELS } from "@/src/outside/town/render/dinerLot"
import { createMason } from "@/src/outside/town/render/mason"
import { planOf } from "@/src/outside/town/sim/map/plans"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

const { houses, ground } = planOf()
const diner = houses.find(({ id }) => id === "diner")!
const front = diner.y + diner.depth
const lot = ground.find(
  ({ is, x, y, width, depth }) =>
    is === "gravel" &&
    x < diner.x &&
    x + width > diner.x + diner.width &&
    y < front + 1 &&
    y + depth > front + 1,
)!
const m = createMason()
layOnLot({ m })
const { position } = m.finish()!.attributes
const corners = Array.from({ length: position.count }, (_, i) => ({
  ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
}))

describe("the lot before the diner", () => {
  it("has nothing on it but what one walks over", () => {
    for (const { x, y, z } of corners) {
      // What is any higher is close to the wall.
      expect(y).toBeLessThan(z < front + 0.3 ? 0.6 : 0.2)
      expect(x).toBeGreaterThan(lot.x - 0.5)
      expect(x).toBeLessThan(lot.x + lot.width + 0.5)
      expect(z).toBeGreaterThan(front)
      // Its tracks begin where the road is.
      expect(z).toBeLessThan(lot.y + lot.depth + 1.5)
    }
  })

  it("has no part of it empty", () => {
    const size = 3
    for (let x = lot.x; x + size <= lot.x + lot.width; x += size)
      for (let z = front; z + size <= lot.y + lot.depth; z += size)
        expect(
          corners.filter(
            (each) =>
              each.x >= x &&
              each.x < x + size &&
              each.z >= z &&
              each.z < z + size,
          ).length,
          `at ${x}, ${z}`,
        ).toBeGreaterThan(20)
  })

  it("has the wheels of every car there at the end of its tracks", () => {
    const cars = playedTownOf().things.filter(
      ({ kind, x, y }) =>
        (kind === "car" || kind === "van") &&
        x > lot.x &&
        x < lot.x + lot.width &&
        y > lot.y &&
        y < lot.y + lot.depth,
    )
    expect(cars.length).toBeGreaterThan(2)
    for (const { x, y, width, depth } of cars)
      expect(
        WHEELS.some(
          ([wx, wz]) =>
            wx > x && wx < x + width && wz > y - 0.3 && wz < y + depth + 0.3,
        ),
      ).toBe(true)
  })
})
