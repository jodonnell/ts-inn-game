import { describe, expect, it } from "vitest"
import { createMason, LAYERS } from "@/src/outside/town/render/mason"
import { blot, trail } from "@/src/outside/town/render/stains"

/** Every corner of what was laid there: where it is, and how far it has worn away. */
const cornersOf = (lay: (m: ReturnType<typeof createMason>) => void) => {
  const m = createMason()
  lay(m)
  const { position, tint, kind } = m.finish()!.attributes
  return Array.from({ length: position.count }, (_, i) => ({
    ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
    ...{ worn: tint.getW(i), layer: LAYERS[kind.getX(i)] },
  }))
}

describe("a stain", () => {
  const [at, wide] = [[5, 0.02, 7] as const, [2, 1] as const]
  const corners = cornersOf((m) => blot(m, at, wide, 0x101010, { seed: 3 }))

  it("lies flat, and nowhere further out than it is said to be wide", () => {
    for (const { x, y, z } of corners) {
      expect(y).toBeCloseTo(at[1])
      expect(
        ((x - at[0]) / wide[0]) ** 2 + ((z - at[2]) / wide[1]) ** 2,
      ).toBeLessThanOrEqual(1.001)
    }
  })

  it("is whole in its middle, and gone at its edge", () => {
    const far = ({ x, z }: { x: number; z: number }) =>
      Math.hypot((x - at[0]) / wide[0], (z - at[2]) / wide[1])
    const sorted = [...corners].sort((a, b) => far(a) - far(b))
    expect(sorted[0].worn).toBe(0)
    expect(sorted.at(-1)!.worn).toBe(1)
    for (const { layer } of corners) expect(layer).toBe("worn")
  })
})

it("leaves a trail from the first point to the last, worn at both its sides", () => {
  const corners = cornersOf((m) =>
    trail(
      m,
      [
        [1, 0.02, 1],
        [4, 0.02, 1.5],
        [6, 0.02, 4],
      ],
      0.3,
      0x101010,
    ),
  )
  expect(Math.min(...corners.map(({ x }) => x))).toBeCloseTo(1, 0)
  expect(Math.max(...corners.map(({ z }) => z))).toBeCloseTo(4, 0)
  expect(new Set(corners.map(({ worn }) => worn))).toContain(1)
  expect(new Set(corners.map(({ worn }) => worn))).toContain(0)
})
