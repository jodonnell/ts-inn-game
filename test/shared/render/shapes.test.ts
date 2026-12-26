import { describe, expect, it, vi } from "vitest"
import { Box3, Vector3, type BufferGeometry } from "three"
import { createCamera } from "@/src/shared/render/camera"
import { ACROSS, PATTERNS } from "@/src/shared/render/patterns"
import {
  ball,
  block,
  bothSides,
  cover,
  cutout,
  flat,
  join,
  post,
  raised,
  rod,
  spindle,
  surface,
} from "@/src/shared/render/shapes"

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

  const trianglesIn = (shape: BufferGeometry) =>
    shape.getAttribute("position").count / 3

  it("takes few triangles for round edges, and fewer for what is small", () => {
    const size = { width: 1, depth: 1 }
    expect(trianglesIn(block({ ...spot, ...size }, 0, 1, 0))).toBe(108)
    // Only soft things are round enough to see more of it.
    expect(trianglesIn(block({ ...spot, ...size }, 0, 1, 0, 0.1))).toBe(300)
    const thin = { width: 1, depth: 0.02 }
    expect(trianglesIn(block({ ...spot, ...thin }, 0, 1, 0))).toBe(12)
    expect(trianglesIn(ball(spot, 1, 0.05, 0))).toBeLessThan(
      trianglesIn(ball(spot, 1, 0.5, 0)) / 2,
    )
    expect(trianglesIn(post(spot, 0.05, 0.05, 0, 1, 0))).toBeLessThan(
      trianglesIn(post(spot, 0.5, 0.5, 0, 1, 0)),
    )
  })

  /** The way each corner of a shape faces, with where it is. */
  const facingsOf = (shape: BufferGeometry) => {
    const places = shape.getAttribute("position")
    const normals = shape.getAttribute("normal")
    return Array.from({ length: places.count }, (_, i) => ({
      place: new Vector3().fromBufferAttribute(places as never, i),
      facing: new Vector3().fromBufferAttribute(normals as never, i),
    }))
  }

  it("turns spindles on a lathe, solid from outside", () => {
    const profile = [
      [0.1, 0],
      [0.3, 0.5],
      [0.1, 1],
    ] as const
    const shape = spindle(spot, profile, 0xffffff)
    const [low, high] = boundsOf(shape)
    expect([low[1], high[1]]).toEqual([0, 1])
    expect(high[0]).toBeCloseTo(2.3)
    for (const { place, facing } of facingsOf(shape)) {
      const out = new Vector3(place.x - spot.x, 0, place.z - spot.z)
      expect(facing.dot(out)).toBeGreaterThan(0)
    }
  })

  it("has soft surfaces, which face whoever sees u go right and v go up", () => {
    const wall = surface(2, 2, (u, v) => [u, v, 0], 0)
    const floor = surface(2, 2, (u, v) => [u, 0, -v], 0)
    expect(trianglesIn(wall)).toBe(8)
    for (const { facing } of facingsOf(wall)) expect(facing.z).toBe(1)
    for (const { facing } of facingsOf(floor)) expect(facing.y).toBe(1)
  })

  it("has cloth sewn of patches, each in its own colour", () => {
    const cloth = surface(
      ...([2, 1] as const),
      (u, v) => [u, v, 0],
      (u) => (u < 0.5 ? 0xff0000 : 0x0000ff),
    )
    const colors = cloth.getAttribute("color")
    facingsOf(cloth).forEach(({ place }, i) => {
      const color = [colors.getX(i), colors.getZ(i)]
      if (place.x < 0.5) expect(color).toEqual([1, 0])
      if (place.x > 0.5) expect(color).toEqual([0, 1])
    })
  })

  it("has thin things with both sides", () => {
    const leaf = bothSides(surface(1, 1, (u, v) => [u, v, 0], 0))
    expect(trianglesIn(leaf)).toBe(4)
    const ways = facingsOf(leaf).map(({ facing }) => facing.z)
    expect(ways.filter((z) => z === 1)).toHaveLength(6)
    expect(ways.filter((z) => z === -1)).toHaveLength(6)
  })

  it("cuts outlines out of boards that face south, and flat ones", () => {
    const outline = [
      [0, 0],
      [2, 0],
      [1, 1],
    ] as const
    expect(boundsOf(cutout(outline, 3, 0.5, 0))).toEqual([
      [0, 0, 3],
      [2, 1, 3.5],
    ])
    const lying = flat(outline, 0.25, 0)
    expect(boundsOf(lying)).toEqual([
      [0, 0.25, 0],
      [2, 0.25, 1],
    ])
    for (const { facing } of facingsOf(lying)) expect(facing.y).toBeCloseTo(1)
  })

  it("bends rods through points", () => {
    const [low, high] = boundsOf(
      rod(
        [
          [0, 0, 0],
          [0, 1, 0],
          [1, 1, 0],
        ],
        0.1,
        0,
      ),
    )
    expect(low[1]).toBeCloseTo(0)
    expect(high[0]).toBeCloseTo(1)
    expect(high[2]).toBeLessThanOrEqual(0.1)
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

  it.each(["south", "east"] as const)(
    "has panels that slope up from their edge, facing %s",
    (facing) => {
      const size =
        facing === "south" ? { width: 2, depth: 0.5 } : { width: 0.5, depth: 2 }
      const shape = raised({ ...spot, ...size }, 1, 1, 0xffffff, facing, 0.25)
      expect(boundsOf(shape)).toEqual([
        [2, 1, 3],
        [2 + size.width, 2, 3 + size.depth],
      ])
      const places = shape.getAttribute("position")
      const normals = shape.getAttribute("normal")
      const front = { along: new Set<number>(), up: new Set<number>() }
      for (let i = 0; i < places.count; i += 1) {
        const isFront =
          facing === "south" ? normals.getZ(i) > 0.99 : normals.getX(i) > 0.99
        if (!isFront) continue
        const along =
          facing === "south" ? places.getX(i) - 2 : places.getZ(i) - 3
        front.along.add(along)
        front.up.add(places.getY(i))
      }
      expect([...front.along].sort()).toEqual([0.25, 1.75])
      expect([...front.up].sort()).toEqual([1.25, 1.75])
    },
  )

  it.each(["south", "east"] as const)(
    "has no lower slope in sight on panels, facing %s",
    (facing) => {
      // It would be a line too thin to draw whole.
      const size =
        facing === "south" ? { width: 2, depth: 0.1 } : { width: 0.1, depth: 2 }
      const shape = raised({ ...spot, ...size }, 1, 1, 0, facing, 0.1)
      const normals = shape.getAttribute("normal")
      const towards = createCamera().position.normalize()
      let below = 0
      for (let i = 0; i < normals.count; i += 1) {
        const normal = new Vector3().fromBufferAttribute(normals as never, i)
        if (normal.y > -0.01) continue
        below += 1
        expect(normal.dot(towards)).toBeLessThan(0)
      }
      expect(below).toBeGreaterThan(0)
    },
  )

  describe("covered with a pattern", () => {
    /** Where each corner of the shape is on the pattern, in tiles. */
    const cornersOf = (shape: BufferGeometry) => {
      const places = shape.getAttribute("position")
      const normals = shape.getAttribute("normal")
      const surfaces = shape.getAttribute("surface")
      return Array.from({ length: places.count }, (_, i) => ({
        place: new Vector3().fromBufferAttribute(places as never, i),
        facing: new Vector3().fromBufferAttribute(normals as never, i),
        across: surfaces.getX(i) * ACROSS.plaster,
        up: (surfaces.getY(i) * ACROSS.plaster) / 2,
        layer: surfaces.getZ(i),
        gloss: surfaces.getW(i),
      }))
    }
    const wall = (x: number, z: number, width: number, depth: number) =>
      cover(block({ x, z, width, depth }, 0, 2, 0, 0), "plaster", 0.5)

    it("has it at its true size on every side", () => {
      const corners = cornersOf(wall(2, 3, 4, 1))
      for (const { place, facing, across, up } of corners) {
        if (Math.abs(facing.y) > 0.5) {
          expect([across, up]).toEqual([place.x, place.z])
        } else {
          expect(across).toBeCloseTo(place.x - place.z)
          expect(up).toBeCloseTo(place.y)
        }
      }
    })

    it("goes on round the corner between two walls", () => {
      const inner = { x: 1, z: 6 }
      const north = wall(inner.x, inner.z - 1, 5, 1)
      const west = wall(inner.x - 1, inner.z, 1, 4)
      /** Where the pattern is at a place on the side that faces this way. */
      const at = (
        shape: BufferGeometry,
        way: "x" | "z",
        x: number,
        z: number,
      ) =>
        cornersOf(shape).find(
          ({ place, facing }) =>
            place.x === x && place.z === z && facing[way] > 0.5,
        )!.across
      // From left to right, as one sees them from in the room
      const start = at(west, "x", inner.x, inner.z + 4)
      const corner = at(west, "x", inner.x, inner.z)
      expect(corner - start).toBeCloseTo(4)
      expect(at(north, "z", inner.x, inner.z)).toBeCloseTo(corner)
      const end = at(north, "z", inner.x + 5, inner.z)
      expect(end - corner).toBeCloseTo(5)
    })

    it("is joined to plain ones, which are matt", () => {
      const joined = join([wall(0, 0, 1, 1), ball(spot, 1, 1, 0xff0000)])
      const kinds = new Set(
        cornersOf(joined).map(({ layer, gloss }) => `${layer}, ${gloss}`),
      )
      expect([...kinds]).toEqual([
        `${PATTERNS.indexOf("plaster")}, 0.5`,
        `${PATTERNS.indexOf("plain")}, 0`,
      ])
    })
  })
})
