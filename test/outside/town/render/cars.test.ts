import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { car, paintOf, van } from "@/src/outside/town/render/cars"
import { createMason } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import { seedOf } from "@/src/outside/town/render/trees"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

const { plan, things } = playedTownOf()
const diner = plan.houses.find(({ id }) => id === "diner")!
/** Those that stand in the diner's lot */
const parked = things.filter(
  ({ kind, x, y }) =>
    (kind === "car" || kind === "van") &&
    Math.abs(x - diner.x) < diner.width &&
    y > diner.y + diner.depth &&
    y < diner.y + diner.depth + 9,
)
const built = (build: (tools: Tools) => void) => {
  const m = createMason()
  build({ m, shine: () => {}, sign: () => {} })
  const shape = m.finish()!
  shape.computeBoundingBox()
  return { shape, ...shape.boundingBox! }
}

describe("a car", () => {
  it("is no larger than its place on the map", () => {
    expect(parked.length).toBeGreaterThan(2)
    const out = 0.12
    for (const thing of parked) {
      const { min, max } = built((tools) => putThing(tools, thing, []))
      const { x, y, width, depth } = thing
      expect(min.x).toBeGreaterThan(x - out)
      expect(max.x).toBeLessThan(x + width + out)
      expect(min.z).toBeGreaterThan(y - out)
      expect(max.z).toBeLessThan(y + depth + out)
      expect(min.y).toBeGreaterThan(-0.02)
    }
  })

  it("costs little enough for the whole town to have many", () => {
    for (const make of [car, van])
      for (const seed of [1, 7, 30]) {
        const { shape } = built((tools) => make(tools, 1.9, 3.9, seed))
        expect(shape.index!.count / 3).toBeLessThan(3000)
      }
  })

  it("isn't painted like the one beside it", () => {
    const [one, other] = parked.filter(({ kind }) => kind === "car")
    expect(paintOf(seedOf(one))).not.toBe(paintOf(seedOf(other)))
  })
})
