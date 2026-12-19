import { describe, expect, it } from "vitest"
import { Box3 } from "three"
import { flowers, pottedPlant } from "@/src/render/foliage"
import { join } from "@/src/render/shapes"

const spot = { x: 3, z: 5 }

const look = (shapes: Parameters<typeof join>[0]) => {
  const shape = join(shapes)
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const corners = Array.from({ length: places.count }, (_, i) => ({
    ...{ x: places.getX(i), y: places.getY(i), z: places.getZ(i) },
    ...{ r: colors.getX(i), g: colors.getY(i), b: colors.getZ(i) },
  }))
  return {
    corners,
    box: new Box3().setFromBufferAttribute(places as never),
    green: corners.filter(({ r, g, b }) => g > 1.3 * r && g > 1.3 * b),
  }
}

describe.each([
  ["a potted plant", pottedPlant],
  ["a vase of flowers", flowers],
])("%s", (_, make) => {
  it("stands on its spot, as tall as asked", () => {
    const { box } = look(make(spot, 0.5, 1))
    expect(box.min.y).toBeCloseTo(0.5)
    expect(box.max.y).toBeGreaterThan(1.3)
    expect(box.max.y).toBeLessThan(1.55)
    const reach = Math.max(
      ...[box.max.x - spot.x, spot.x - box.min.x],
      ...[box.max.z - spot.z, spot.z - box.min.z],
    )
    expect(reach).toBeGreaterThan(0.15)
    expect(reach).toBeLessThan(0.5)
  })

  it("has leaves of several greens all around it", () => {
    const { green } = look(make(spot, 0, 1))
    expect(
      new Set(green.map(({ r, g, b }) => `${r}, ${g}, ${b}`)).size,
    ).toBeGreaterThan(2)
    const quarters = new Set(
      green.map(({ x, z }) => `${x > spot.x}, ${z > spot.z}`),
    )
    expect(quarters.size).toBe(4)
  })

  it("has few triangles", () => {
    expect(look(make(spot, 0, 1)).corners.length / 3).toBeLessThan(1500)
  })
})

it("has no two plants alike", () => {
  const reach = (x: number) =>
    look(pottedPlant({ x, z: 0 }, 0, 1)).box.max.x - x
  expect(reach(1)).not.toBeCloseTo(reach(2), 3)
})
