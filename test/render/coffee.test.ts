import { describe, expect, it } from "vitest"
import { Box3, Color, Vector3 } from "three"
import { COFFEE, coffeeMachine } from "@/src/render/coffee"
import { join } from "@/src/render/shapes"

const area = { x: 3, z: 5, width: 1, depth: 1 }
const build = (isFull: boolean) => {
  const shape = join(coffeeMachine(area, isFull))
  const places = shape.getAttribute("position")
  const colors = shape.getAttribute("color")
  const coffee = new Color(COFFEE)
  const corners = Array.from({ length: places.count }, (_, i) => ({
    at: new Vector3().fromBufferAttribute(places as never, i),
    isCoffee: Math.abs(colors.getX(i) - coffee.r) < 1e-6,
  }))
  return {
    corners,
    box: new Box3().setFromPoints(corners.map(({ at }) => at)),
  }
}

describe("the coffee machine", () => {
  it.each([
    ["empty", false],
    ["full", true],
  ])("stands on the floor in its place when %s", (_, isFull) => {
    const { box, corners } = build(isFull)
    expect(box.min.y).toBeCloseTo(0)
    // No higher than people
    expect(box.max.y).toBeLessThan(1.43)
    expect(box.min.x).toBeGreaterThanOrEqual(area.x)
    expect(box.max.x).toBeLessThanOrEqual(area.x + area.width)
    expect(box.min.z).toBeGreaterThanOrEqual(area.z)
    expect(box.max.z).toBeLessThanOrEqual(area.z + area.depth)
    expect(corners.length / 3).toBeLessThan(2200)
  })

  it("has coffee in it only when it is full, and is as big either way", () => {
    const [empty, full] = [build(false), build(true)]
    expect(empty.corners.some(({ isCoffee }) => isCoffee)).toBe(false)
    expect(full.corners.some(({ isCoffee }) => isCoffee)).toBe(true)
    expect(full.box.min.distanceTo(empty.box.min)).toBeCloseTo(0)
    expect(full.box.max.distanceTo(empty.box.max)).toBeCloseTo(0)
  })
})
