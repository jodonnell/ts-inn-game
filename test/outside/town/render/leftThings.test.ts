import { expect, it } from "vitest"
import { hatOn } from "@/src/outside/town/render/leftThings"

it("has a hat on the head of who wears it: low and ahead of one of clay", () => {
  const at = { x: 5, z: 5 }
  const [clay, glazed] = (["clay", "glazed"] as const).map((kind) =>
    hatOn({ kind, way: 0 }, at),
  )
  expect(clay.y).toBeLessThan(glazed.y)
  // It looks east.
  expect(clay.x).toBeGreaterThan(at.x)
  expect(clay.z).toBeCloseTo(at.z)
  expect(glazed).toMatchObject(at)
})
