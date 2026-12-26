import { describe, expect, it } from "vitest"
import { createCamera, flatten } from "@/src/shared/render/camera"
import { OUTLINE_REACH, outlineOf } from "@/src/render/outline"
import { block, join } from "@/src/shared/render/shapes"
import type { SpacePoint } from "@/src/shared/render/space"

const box = { x: 0, z: 0, width: 2, depth: 1 }
const HEIGHT = 0.8
const outline = outlineOf(block(box, 0, HEIGHT, 0, 0))
const towards = createCamera().position.normalize()
const depthOf = ({ x, y, z }: SpacePoint) =>
  x * towards.x + y * towards.y + z * towards.z

/** What the outline has right where a point is seen, and so much beside it. */
const at = (point: SpacePoint, right = 0, down = 0) => {
  const { x, y } = flatten(point)
  return outline.at(x + right, y + down)
}

describe("the outline of something", () => {
  it("starts where the thing ends, as the camera sees it, and covers none of it", () => {
    const onIt = [
      { x: 1, y: HEIGHT, z: 0.5 },
      { x: 1.9, y: 0.1, z: 0.95 },
      { x: 0.1, y: 0.1, z: 0.95 },
      { x: 0.1, y: HEIGHT, z: 0.1 },
    ]
    for (const point of onIt) expect(at(point).away).toBe(0)
  })

  it("is as far from the thing as it is on the screen, and ends at its reach", () => {
    // Its corner nearest to the camera, on the floor
    const corner = { x: 2, y: 0, z: 1 }
    for (const down of [0.05, 0.1, OUTLINE_REACH - 0.03])
      expect(at(corner, 0, down).away).toBeCloseTo(down, 1)
    expect(at(corner, 0, 3 * OUTLINE_REACH).away).toBeCloseTo(OUTLINE_REACH)
  })

  it("is over the floor before the thing, but behind who stands before that", () => {
    const { x, z } = { x: 1, z: 1 }
    for (const out of [0.05, 0.1, 0.2]) {
      const floor = { x, y: 0, z: z + out }
      const { depth, away } = at(floor)
      expect(away).toBeGreaterThan(0)
      expect(depth).toBeGreaterThan(depthOf(floor))
    }
    // They stand before its middle, clear of it, and are seen over its edge.
    const edge = flatten({ x, y: 0, z: z + 0.05 })
    const legs = { x, z: z + 0.4 }
    const y = (flatten({ ...legs, y: 0 }).y - edge.y) / Math.cos(Math.PI / 6)
    const { depth } = outline.at(flatten({ ...legs, y }).x, edge.y)
    expect(depth).toBeLessThan(depthOf({ ...legs, y }))
  })

  it("goes round two things that are apart, each by itself", () => {
    const [one, other] = [0, 3].map((x) =>
      block({ ...box, x, width: 1 }, 0, HEIGHT, 0, 0),
    )
    const both = outlineOf(join([one, other]))
    const between = flatten({ x: 2, y: 0.4, z: 0.5 })
    expect(both.at(between.x, between.y).away).toBeCloseTo(OUTLINE_REACH)
  })
})
