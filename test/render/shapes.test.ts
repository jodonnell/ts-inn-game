import { describe, expect, it, vi } from "vitest"
import { Box3, Vector3, type BufferGeometry } from "three"
import { ball, block, join, post } from "@/src/render/shapes"

const boundsOf = (shape: BufferGeometry) => {
  const { min, max } = new Box3().setFromBufferAttribute(
    shape.getAttribute("position") as never,
  )
  return [min.toArray(), max.toArray()].map((corner) =>
    corner.map((value) => Number(value.toFixed(5))),
  )
}

describe("shapes", () => {
  const spot = { x: 2, z: 3 }

  it("has blocks from their corner, standing at a height", () => {
    const shape = block({ ...spot, width: 4, depth: 1 }, 0.5, 2, 0xffffff)
    expect(boundsOf(shape)).toEqual([
      [2, 0.5, 3],
      [6, 2.5, 4],
    ])
  })

  it("has posts and balls around their middle", () => {
    expect(boundsOf(post(spot, 0.5, 0.25, 1, 2, 0xffffff))).toEqual([
      [1.5, 1, 2.5],
      [2.5, 3, 3.5],
    ])
    const { x, y, z } = new Vector3(...boundsOf(ball(spot, 1, 0.5, 0))[1])
    expect([x, y, z]).toEqual([2.5, 1.5, 3.5])
  })

  it("joins shapes into one, each in its own colour", () => {
    const [red, blue] = [ball(spot, 1, 1, 0xff0000), ball(spot, 9, 1, 0x0000ff)]
    const freed = [vi.spyOn(red, "dispose"), vi.spyOn(blue, "dispose")]

    const joined = join([red, blue])

    const heights = joined.getAttribute("position")
    const colors = joined.getAttribute("color")
    const colorsAt = (isThere: (y: number) => boolean) => {
      const found = new Set<string>()
      for (let i = 0; i < heights.count; i += 1) {
        if (!isThere(heights.getY(i))) continue
        found.add([colors.getX(i), colors.getY(i), colors.getZ(i)].join())
      }
      return [...found]
    }
    expect(colorsAt((y) => y < 5)).toEqual(["1,0,0"])
    expect(colorsAt((y) => y > 5)).toEqual(["0,0,1"])
    for (const spy of freed) expect(spy).toHaveBeenCalledOnce()
  })
})
