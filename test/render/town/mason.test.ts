import { describe, expect, it } from "vitest"
import { createMason } from "@/src/render/town/mason"

const heights = (shape: ReturnType<ReturnType<typeof createMason>["finish"]>) =>
  Array.from({ length: shape!.getAttribute("position").count }, (_, i) =>
    shape!.getAttribute("position").getY(i),
  )

describe("what the town is built of", () => {
  it("stands where it is put, turned as it is told", () => {
    const mason = createMason()
    mason.at({ x: 10, z: 20, turn: 1 }, () =>
      mason.box([0, 0, 0], [2, 1, 1], 0xffffff),
    )
    const shape = mason.finish()!
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox!
    expect(max.y).toBeCloseTo(1)
    // A quarter turned, it goes along the other way.
    expect(max.x - min.x).toBeCloseTo(1, 1)
    expect(max.z - min.z).toBeCloseTo(2, 1)
    expect((min.x + max.x) / 2).toBeCloseTo(10, 1)
    expect((min.z + max.z) / 2).toBeCloseTo(20, 1)
  })

  it("has no sides that neither the camera nor the moon sees", () => {
    const mason = createMason()
    mason.box([0, 0, 0], [1, 1, 1], 0xffffff, { soft: 0 })
    const normals = mason.finish()!.getAttribute("normal")
    for (let i = 0; i < normals.count; i += 1) {
      expect(normals.getY(i)).toBeGreaterThan(-0.5)
      expect(normals.getZ(i)).toBeGreaterThan(-0.9)
    }
  })

  it("is nothing where nothing was built", () => {
    expect(createMason().finish()).toBeNull()
  })

  it("keeps what a thing glows with, and which house it is of", () => {
    const mason = createMason()
    mason.box([0, 0, 0], [1, 1, 1], 0xff0000)
    mason.with({ glow: 2, house: 3 }, () =>
      mason.box([0, 5, 0], [1, 1, 1], 0xff0000),
    )
    const shape = mason.finish()!
    const [tint, kind] = [
      shape.getAttribute("tint"),
      shape.getAttribute("kind"),
    ]
    heights(shape).forEach((y, i) => {
      expect(tint.getW(i) > 0).toBe(y >= 5)
      expect(kind.getZ(i) > 0).toBe(y >= 5)
    })
  })
})
