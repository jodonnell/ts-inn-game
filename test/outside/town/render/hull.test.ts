import { expect, it } from "vitest"
import { hull, type Section } from "@/src/outside/town/render/hull"
import { createMason } from "@/src/outside/town/render/mason"

const SECTIONS: readonly Section[] = [
  [-2, 0.7, 0.5],
  [-1.6, 0.9, 0.7],
  [1.6, 0.9, 0.7],
  [2, 0.7, 0.5],
]

it("has a skin over all of its sections, whose outside is outside", () => {
  const m = createMason({ isWhole: true })
  hull(m, SECTIONS, 0.2, () => 0xffffff)
  const shape = m.finish()!
  shape.computeBoundingBox()
  const { min, max } = shape.boundingBox!
  expect([min.z, max.z]).toEqual([-2, 2])
  expect(max.x).toBeCloseTo(0.9)
  expect(max.y).toBeCloseTo(0.7)
  expect(min.y).toBeCloseTo(0.2)
  const [at, way] = [shape.attributes.position, shape.attributes.normal]
  const index = shape.index!
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((by) => {
      const own = index.getX(i + by)
      return [at.getX(own), at.getY(own), at.getZ(own)]
    })
    const [u, v] = [b, c].map((to) => to.map((each, by) => each - a[by]))
    const flat = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ]
    if (Math.hypot(...flat) < 1e-6) continue
    // Away from its middle, and that is how the light finds it too.
    const [x, y, z] = [0, 1, 2].map((by) => (a[by] + b[by] + c[by]) / 3)
    expect(flat[0] * x + flat[1] * (y - 0.3) + flat[2] * z).toBeGreaterThan(0)
    const own = index.getX(i)
    expect(
      flat[0] * way.getX(own) +
        flat[1] * way.getY(own) +
        flat[2] * way.getZ(own),
    ).toBeGreaterThan(-1e-6)
  }
})
