import { describe, expect, it } from "vitest"
import { Box3, Mesh, Raycaster, Vector3 } from "three"
import { FURNITURE, TOPS, type Piece } from "@/src/render/furniture"
import { join, POLISHED } from "@/src/render/shapes"
import { coversOf } from "./looking"

/** How much of the floor each covers in the inn, where it isn't a tile. */
const SIZES: Partial<Record<Piece, readonly [width: number, depth: number]>> = {
  ...{ wardrobe: [2, 1], trunk: [0.8, 1.4], bath: [0.95, 2.1] },
  ...{ bed: [1, 2], daybed: [1, 2], bureau: [2, 1] },
  ...{ desk: [7, 1], settee: [2, 1], table: [2, 1] },
  ...{ nightstand: [0.8, 0.8], basin: [0.85, 0.65], umbrellas: [0.7, 0.7] },
}
const build = (piece: Piece) => {
  const [width, depth] = SIZES[piece] ?? [1, 1]
  const area = { x: 3, z: 5, width, depth }
  const shape = join(FURNITURE[piece](area))
  const places = shape.getAttribute("position")
  const corners = Array.from({ length: places.count }, (_, i) =>
    new Vector3().fromBufferAttribute(places as never, i),
  )
  return { area, shape, corners, box: new Box3().setFromPoints(corners) }
}
const pieces = Object.keys(FURNITURE) as Piece[]

describe("furniture", () => {
  it.each(pieces)("has a %s that stands on the floor in its place", (piece) => {
    const { area, box, corners } = build(piece)
    expect(box.min.y).toBeCloseTo(0)
    // Below the camera's view over the walls at the back
    expect(box.max.y).toBeLessThan(1.75)
    expect(box.min.x).toBeGreaterThanOrEqual(area.x)
    expect(box.max.x).toBeLessThanOrEqual(area.x + area.width)
    expect(box.min.z).toBeGreaterThanOrEqual(area.z)
    expect(box.max.z).toBeLessThanOrEqual(area.z + area.depth)
    // As many as a guest's bed may have, or a lot fewer
    const most = piece === "bed" ? 6000 : 2200
    expect(corners.length / 3).toBeLessThan(most)
  })

  it.each(["cabinet", "wardrobe", "nightstand", "bath"] as const)(
    "has a %s on feet, so that one sees under it",
    (piece) => {
      const { corners, box } = build(piece)
      const [width, depth] = [box.max.x - box.min.x, box.max.z - box.min.z]
      const low = corners.filter(({ y }) => y < 0.06)
      expect(low.length).toBeGreaterThan(0)
      for (const { x, z } of low) {
        const toSide = Math.min(x - box.min.x, box.max.x - x) / width
        const toEnd = Math.min(z - box.min.z, box.max.z - z) / depth
        expect(Math.max(toSide, toEnd)).toBeLessThan(0.3)
      }
    },
  )

  it.each(["cabinet", "desk", "wardrobe", "nightstand", "bureau"] as const)(
    "has a %s of varnished wood, with brass on it",
    (piece) => {
      const covers = coversOf(build(piece).shape)
      const wood = covers.filter(({ pattern }) => pattern === "wood")
      expect(wood.length).toBeGreaterThan(0)
      for (const { gloss } of wood) {
        expect(gloss).toBeGreaterThan(0.3)
        expect(gloss).toBeLessThanOrEqual(1)
      }
      expect(covers).toContainEqual({ pattern: "plain", gloss: POLISHED })
    },
  )

  it.each(Object.entries(TOPS) as [Piece, number][])(
    "has a %s with a flat top to put things on",
    (piece, height) => {
      const { area, corners } = build(piece)
      // Most of it, but for what it may have along the wall
      const front = area.z + 0.45 * area.depth
      const open = corners.filter(({ z }) => z > front)
      expect(Math.max(...open.map(({ y }) => y))).toBeCloseTo(height, 1)
    },
  )

  it.each(["toilet", "bath", "basin"] as const)(
    "has a %s of glazed china",
    (piece) => {
      const glosses = coversOf(build(piece).shape).map(({ gloss }) => gloss)
      expect(glosses).toContain(1)
    },
  )

  it("has only small brass on the front of the desk, unlike a key", () => {
    const { area, shape } = build("desk")
    const places = shape.getAttribute("position")
    const surface = shape.getAttribute("surface")
    const heights: number[] = []
    for (let i = 0; i < places.count; i += 1) {
      if (surface.getW(i) !== POLISHED) continue
      // Not the gilt line around it, under its top
      const isOnDoors = places.getY(i) < TOPS.desk - 0.13
      if (isOnDoors) heights.push(places.getY(i))
      if (isOnDoors) expect(places.getZ(i)).toBeGreaterThan(area.z + 0.8)
    }
    expect(heights.length).toBeGreaterThan(0)
    expect(Math.max(...heights) - Math.min(...heights)).toBeLessThan(0.1)
  })

  it("has a daybed to lie on, with its back and arms around it", () => {
    const { area, corners } = build("daybed")
    const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
    const highest = (isThere: (at: Vector3) => boolean) =>
      Math.max(...corners.filter(isThere).map(({ y }) => y))
    const seat = highest(
      ({ x, z }) => x > middle.x && Math.abs(z - middle.z) < 0.45,
    )
    expect(seat).toBeGreaterThan(0.35)
    expect(seat).toBeLessThan(0.6)
    expect(highest(({ x }) => x < area.x + 0.25)).toBeGreaterThan(seat + 0.2)
    for (const way of [-1, 1]) {
      const arm = highest(({ z }) => way * (z - middle.z) > 0.8)
      expect(arm).toBeGreaterThan(seat + 0.05)
    }
  })

  it.each([
    ["settee", "south"],
    ["armchair", "east"],
  ] as const)("has a %s to sit on that faces %s", (piece, facing) => {
    const { area, shape } = build(piece)
    const sofa = new Mesh(shape)
    const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
    const along = facing === "south" ? area.width : area.depth
    /** How high it is, so far from its back and to a side from its middle. */
    const highAt = (out: number, side: number) => {
      const spot =
        facing === "south"
          ? { x: middle.x + side, z: area.z + out }
          : { x: area.x + out, z: middle.z + side }
      const above = new Vector3(spot.x, 3, spot.z)
      const ray = new Raycaster(above, new Vector3(0, -1, 0))
      return ray.intersectObject(sofa)[0].point.y
    }
    const seat = highAt(0.6, along / 5)
    expect(seat).toBeGreaterThan(0.35)
    expect(seat).toBeLessThan(0.6)
    const back = highAt(0.15, along / 5)
    expect(back).toBeGreaterThan(seat + 0.25)
    // So that nobody behind it is hidden above the waist
    expect(back).toBeLessThan(0.95)
    for (const way of [-1, 1]) {
      const arm = highAt(0.6, way * (along / 2 - 0.14))
      expect(arm).toBeGreaterThan(seat + 0.05)
    }
  })

  it("has panels all along the front of a desk, however long it is", () => {
    const across = (width: number) => {
      const area = { x: 1, z: 7, width, depth: 1 }
      const shape = join(FURNITURE.desk(area))
      const places = shape.getAttribute("position")
      // The slopes around each, right on its front
      const at = new Set<number>()
      for (let i = 0; i < places.count; i += 1) {
        const [y, z] = [places.getY(i), places.getZ(i)]
        if (y < 0.3 || y > 0.7 || z < 7.87) continue
        at.add(Math.floor(places.getX(i)))
      }
      return [...at].sort()
    }
    expect(across(1)).toEqual([1])
    expect(across(7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it("has a bath one can look into", () => {
    const { area, corners, box } = build("bath")
    const [x, z] = [area.x + area.width / 2, area.z + area.depth / 2]
    const inside = corners.filter(
      (at) => Math.abs(at.x - x) < 0.2 && Math.abs(at.z - z) < 0.5,
    )
    const rim = corners.filter((at) => at.z > z + 0.3).map(({ y }) => y)
    expect(Math.max(...inside.map(({ y }) => y))).toBeLessThan(
      Math.max(...rim) - 0.3,
    )
    expect(box.max.y).toBeGreaterThan(1)
  })
  it("has a curtain at one end of the bath, from its rail into the tub", () => {
    const { area, corners } = build("bath")
    const [x, z] = [area.x + area.width / 2, area.z + area.depth / 2]
    const inFront = corners.filter((at) => at.x > x + 0.2 && at.y > 0.65)
    const heights = inFront.map(({ y }) => y)
    expect(Math.max(...heights)).toBeGreaterThan(1.5)
    expect(Math.min(...heights)).toBeLessThan(0.8)
    // Drawn aside, so that one still sees the tub and the window behind it
    for (const at of inFront) expect(at.z).toBeLessThan(z - 0.3)
  })
})
