import { expect, it } from "vitest"
import { layOnCanopy } from "@/src/outside/town/render/canopyRoof"
import { HOUSE_LOOKS } from "@/src/outside/town/render/looks"
import { createMason } from "@/src/outside/town/render/mason"
import { planOf } from "@/src/outside/town/sim/map/plans"

it("has things lie on the canopy, none beyond its edge, that go away with it", () => {
  const canopy = planOf().houses.find(({ id }) => id === "canopy")!
  const part = 7
  const m = createMason()
  layOnCanopy({ m }, canopy, part)
  const { position, kind } = m.finish()!.attributes
  expect(position.count).toBeGreaterThan(100)
  const roof = HOUSE_LOOKS.canopy.floors[0]
  for (let i = 0; i < position.count; i += 1) {
    expect(kind.getZ(i)).toBe(part)
    expect(position.getY(i)).toBeGreaterThanOrEqual(roof)
    expect(position.getX(i)).toBeGreaterThan(canopy.x)
    expect(position.getX(i)).toBeLessThan(canopy.x + canopy.width)
    expect(position.getZ(i)).toBeGreaterThan(canopy.y)
    expect(position.getZ(i)).toBeLessThan(canopy.y + canopy.depth)
  }
})
