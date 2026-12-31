import { describe, expect, it } from "vitest"
import { createMason } from "@/src/outside/town/render/mason"
import { layOnStationLot, STOOD } from "@/src/outside/town/render/stationLot"
import { planOf } from "@/src/outside/town/sim/map/plans"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

const { houses, ground } = planOf()
const station = houses.find(({ id }) => id === "gasStation")!
const front = station.y + station.depth
const lot = ground.find(
  ({ is, x, y, width, depth }) =>
    is === "asphalt" &&
    x < station.x + 1 &&
    x + width > station.x + station.width &&
    y > front &&
    y < front + 5 &&
    depth > 5,
)!
const m = createMason()
layOnStationLot({ m })
const { position } = m.finish()!.attributes
const corners = Array.from({ length: position.count }, (_, i) => ({
  ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
}))

describe("the ground about the pumps", () => {
  it("has nothing on it but what one walks over", () => {
    for (const { x, y, z } of corners) {
      expect(y).toBeLessThan(0.2)
      expect(x).toBeGreaterThan(lot.x - 1)
      expect(x).toBeLessThan(lot.x + lot.width + 1)
      expect(z).toBeGreaterThan(front)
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

  it("has oil where cars stand, and where they stood at the pumps", () => {
    const { things } = playedTownOf()
    const isOn = ({ x, y }: { x: number; y: number }) =>
      x > lot.x && x < lot.x + lot.width && y > front && y < lot.y + lot.depth
    const cars = things.filter((each) => each.kind === "car" && isOn(each))
    expect(cars.length).toBeGreaterThan(0)
    for (const { x, y, width, depth } of cars)
      expect(
        STOOD.some(
          ([ox, oz]) =>
            ox > x && ox < x + width && oz > y - 0.3 && oz < y + depth + 0.3,
        ),
      ).toBe(true)
    // A car stands beside a pump, within reach of its hose.
    for (const pump of things.filter(({ kind }) => kind === "fuelPump"))
      expect(
        STOOD.some(
          ([x, z]) =>
            Math.abs(x - pump.x - pump.width / 2) < 3.2 &&
            Math.abs(z - pump.y - pump.depth / 2) < 2,
        ),
      ).toBe(true)
  })
})
