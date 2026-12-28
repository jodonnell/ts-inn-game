import { describe, expect, it } from "vitest"
import { Box3, Mesh, Raycaster, Vector3 } from "three"
import { FURNITURE, TOPS, type Piece } from "@/src/render/furniture"
import { join, POLISHED } from "@/src/shared/render/shapes"
import { BODY } from "@/src/shared/render/stance"
import { fireOf } from "@/src/render/stove"
import { coversOf } from "../shared/render/looking"

/** How much of the floor each covers in the inn, where it isn't a tile. */
const SIZES: Partial<Record<Piece, readonly [width: number, depth: number]>> = {
  ...{ wardrobe: [2, 1], trunk: [0.8, 1.4], bath: [0.95, 2.1] },
  ...{ bed: [1, 2], daybed: [1, 2], bureau: [2, 1] },
  ...{ games: [1, 3], desk: [7, 1], settee: [2, 1], table: [2, 1] },
  ...{ nightstand: [0.8, 0.8], basin: [0.85, 0.65], umbrellas: [0.7, 0.7] },
  "writing-desk": [1, 2],
  // Of the bar
  ...{ bottles: [5.6, 0.8], barsink: [2.2, 0.8], counter: [8, 0.9] },
  ...{ barstool: [0.7, 0.7], bartable: [3.2, 1.1], jukebox: [0.8, 1.3] },
  toaster: [1.5, 1],
  pass: [4, 1],
  stored: [5.25, 2],
  ...{ can: [0.9, 0.9], dumpster: [2, 1], linens: [1.5, 1], towels: [1.5, 1] },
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
    // As many as a guest's bed may have, or a lot fewer. The bar has all its bottles in one, and
    // the daybed its blanket.
    const most =
      { bed: 6000, daybed: 4000, stored: 3000, bottles: 7000 }[
        piece as string
      ] ?? 2200
    expect(corners.length / 3).toBeLessThan(most)
  })

  it("has a wardrobe along a wall on the left with its doors to the east", () => {
    const [length, depth] = SIZES.wardrobe!
    const area = { x: 3, z: 5, width: depth, depth: length }
    const shape = join(FURNITURE.wardrobe(area))
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox!
    expect(min.x).toBeGreaterThanOrEqual(area.x)
    expect(max.x).toBeLessThanOrEqual(area.x + area.width)
    expect(min.z).toBeGreaterThanOrEqual(area.z)
    expect(max.z).toBeLessThanOrEqual(area.z + area.depth)
    // As long along that wall as it is along the one at the back
    const { min: left, max: right } = build("wardrobe").box
    expect(max.z - min.z).toBeCloseTo(right.x - left.x)
    // The brass of its doors is on the side to the room.
    const [places, surface] = ["position", "surface"].map((name) =>
      shape.getAttribute(name),
    )
    const middle = area.x + area.width / 2
    for (let i = 0; i < places.count; i += 1)
      if (surface.getW(i) === POLISHED)
        expect(places.getX(i)).toBeGreaterThan(middle)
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

  it.each([
    "cabinet",
    "desk",
    "wardrobe",
    "nightstand",
    "bureau",
    "writing-desk",
  ] as const)("has a %s of varnished wood, with brass on it", (piece) => {
    const covers = coversOf(build(piece).shape)
    const wood = covers.filter(({ pattern }) => pattern === "wood")
    expect(wood.length).toBeGreaterThan(0)
    for (const { gloss } of wood) {
      expect(gloss).toBeGreaterThan(0.3)
      expect(gloss).toBeLessThanOrEqual(1)
    }
    expect(covers).toContainEqual({ pattern: "plain", gloss: POLISHED })
  })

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

  it("has a toilet with its seat up around an open bowl", () => {
    const { area, shape } = build("toilet")
    const [x, z] = [area.x + area.width / 2, area.z + area.depth / 2]
    const heightAt = (south: number) => {
      const from = new Vector3(x, 2, z + south)
      const ray = new Raycaster(from, new Vector3(0, -1, 0))
      return ray.intersectObject(new Mesh(shape))[0].point.y
    }
    expect(heightAt(0)).toBeLessThan(heightAt(0.3) - 0.1)
  })

  it("has brass along the foot of the desk, and none on its front like a key", () => {
    const { area, shape } = build("desk")
    const places = shape.getAttribute("position")
    const surface = shape.getAttribute("surface")
    const brass = Array.from({ length: places.count }, (_, i) => i)
      .filter((i) => surface.getW(i) === POLISHED)
      .map((i) => ({ x: places.getX(i), y: places.getY(i) }))
    // Not the gilt line around it, under its top
    const under = brass.filter(({ y }) => y < TOPS.desk - 0.13)
    const along = under.map(({ x }) => x)
    expect(Math.max(...along) - Math.min(...along)).toBeGreaterThan(
      0.85 * area.width,
    )
    for (const { y } of under) expect(y).toBeLessThan(0.2)
  })

  it.each(["settee", "armchair"] as const)(
    "has a %s of red leather",
    (piece) => {
      const { shape } = build(piece)
      const [colors, surface] = ["color", "surface"].map((name) =>
        shape.getAttribute(name),
      )
      const red = Array.from({ length: colors.count }, (_, i) => i).filter(
        (i) => colors.getX(i) > 3 * Math.max(colors.getY(i), colors.getZ(i)),
      )
      // Most of it, and it shines a little
      expect(red.length).toBeGreaterThan(0.5 * colors.count)
      expect(surface.getW(red[0])).toBeGreaterThan(0.2)
    },
  )

  it("has a plant in a pot of pale clay", () => {
    const { shape } = build("plant")
    const colors = shape.getAttribute("color")
    // First the pot, which is as light as the plaster behind it
    const [r, g, b] = [colors.getX(0), colors.getY(0), colors.getZ(0)]
    expect(Math.min(r, g, b)).toBeGreaterThan(0.3)
    expect(r).toBeGreaterThan(b)
  })

  it("has a cart of brass for luggage, with none on it that one could carry", () => {
    const { area, box, shape } = build("cart")
    expect(box.max.y).toBeGreaterThan(1)
    const places = shape.getAttribute("position")
    const surface = shape.getAttribute("surface")
    for (let i = 0; i < places.count; i += 1)
      if (places.getY(i) > 0.3) expect(surface.getW(i)).toBe(POLISHED)
    // One sees through its hoop, down to its deck.
    const down = new Raycaster(
      new Vector3(area.x + area.width / 2, 1, area.z + area.depth / 2),
      new Vector3(0, -1, 0),
    )
    const [deck] = down.intersectObject(new Mesh(shape))
    expect(deck.point.y).toBeLessThan(0.3)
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

  it.each([
    ["settee", "south"],
    ["armchair", "east"],
    ["daybed", "east"],
  ] as const)(
    "has a %s with a buttoned back, and piping along its edges",
    (piece, facing) => {
      const { area, shape } = build(piece)
      const sofa = new Mesh(shape)
      const isSouth = facing === "south"
      const [start, along] = isSouth
        ? [area.x, area.width]
        : [area.z, area.depth]
      // Over the cushions that lie on a daybed
      const height = piece === "daybed" ? 0.7 : 0.62
      /** How far out its back is at each spot on a line across it. */
      const outs = Array.from({ length: 60 }, (_, i) => {
        const at = start + along / 2 + (i / 59 - 0.5) * (along - 0.6)
        const from = isSouth
          ? new Vector3(at, height, area.z + 3)
          : new Vector3(area.x + 3, height, at)
        const ahead = isSouth ? new Vector3(0, 0, -1) : new Vector3(-1, 0, 0)
        const [{ point }] = new Raycaster(from, ahead).intersectObject(sofa)
        return isSouth ? point.z - area.z : point.x - area.x
      })
      expect(Math.max(...outs) - Math.min(...outs)).toBeGreaterThan(0.015)
      const hollows = outs.filter(
        (out, i) => i > 0 && i < 59 && out < outs[i - 1] && out <= outs[i + 1],
      )
      expect(hollows.length).toBeGreaterThanOrEqual(along > 1 ? 4 : 1)

      // The cloth, the lighter cushions, the piping, and the wood of the feet
      const colors = shape.getAttribute("color")
      const seen = new Set<string>()
      for (let i = 0; i < colors.count; i += 1)
        seen.add([colors.getX(i), colors.getY(i), colors.getZ(i)].join())
      expect(seen.size).toBeGreaterThanOrEqual(4)
    },
  )

  it("has a writing desk and a chair that fit someone who sits and works there", () => {
    // As they stand in guest rooms: the chair to the east of the desk's south half
    const deskArea = { x: 0, z: 0, width: 1, depth: 2 }
    const desk = new Mesh(join(FURNITURE["writing-desk"](deskArea)))
    const chairArea = { x: 1, z: 1, width: 1, depth: 1 }
    const chair = new Mesh(join(FURNITURE["desk-chair"](chairArea)))
    const highAt = (piece: Mesh, x: number, z: number) => {
      const ray = new Raycaster(new Vector3(x, 3, z), new Vector3(0, -1, 0))
      return ray.intersectObject(piece)[0]?.point.y ?? 0
    }
    const { min, max } = new Box3().setFromObject(chair)
    const middle = (min.z + max.z) / 2
    // Its seat is in front, and its back is away from the desk
    const seat = highAt(chair, min.x + 0.15, middle)
    expect(seat).toBeGreaterThan(0.4)
    expect(seat).toBeLessThan(0.55)
    expect(highAt(chair, max.x - 0.04, middle)).toBeGreaterThan(seat + 0.3)
    // The top is flat there, for a laptop
    const top = TOPS["writing-desk"]
    for (const x of [0.35, 0.5, 0.7])
      for (const aside of [-0.25, 0, 0.25])
        expect(highAt(desk, x, middle + aside)).toBeCloseTo(top, 1)
    // Hands reach well over its edge from the front of the seat.
    const { upper, lower } = BODY.arm
    const hands = min.x + 0.2 - 0.9 * (upper + lower)
    const edge = new Box3().setFromObject(desk).max.x
    expect(edge - hands).toBeGreaterThan(0)
    // They are clear of it themselves.
    expect(min.x).toBeGreaterThan(edge)
    // And under it there is room for their knees, from side to side.
    for (const aside of [-0.2, 0, 0.2]) {
      const knees = new Vector3(3, seat + 0.14, middle + aside)
      const [hit] = new Raycaster(
        ...([knees, new Vector3(-1, 0, 0)] as const),
      ).intersectObject(desk)
      expect(hit?.point.x ?? 0).toBeLessThan(0.4)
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

  it("has a stove with a pipe into the wall, and a door to see the fire by", () => {
    const { area, shape, corners, box } = build("stove")
    const middle = area.x + area.width / 2
    // The pipe is all there is above people's chests, and it ends in the wall.
    const pipe = corners.filter(({ y }) => y > 1.1)
    expect(box.max.y).toBeGreaterThan(1.4)
    for (const { x, z } of pipe) {
      expect(Math.abs(x - middle)).toBeLessThan(0.12)
      expect(z).toBeLessThan(area.z + 0.35)
    }
    expect(Math.min(...pipe.map(({ z }) => z))).toBeLessThan(area.z + 0.03)
    // Iron, with nothing on it that shines like a key
    const colors = shape.getAttribute("color")
    const dark = corners.filter((_, i) => colors.getX(i) < 0.1).length
    expect(dark).toBeGreaterThan(corners.length / 3)

    const fire = new Box3().setFromBufferAttribute(
      fireOf(area).getAttribute("position") as never,
    )
    expect(fire.max.x - fire.min.x).toBeGreaterThan(0.3)
    expect(fire.max.y - fire.min.y).toBeGreaterThan(0.2)
    const ray = new Raycaster(
      fire.getCenter(new Vector3()).setZ(area.z + 2),
      new Vector3(0, 0, -1),
    )
    const [front] = ray.intersectObject(new Mesh(shape))
    // Right in front of the iron
    expect(fire.max.z - front.point.z).toBeGreaterThan(0)
    expect(fire.max.z - front.point.z).toBeLessThan(0.02)
  })

  it("has a games table with a seat at both ends, and pieces on its board", () => {
    const { area, shape, corners } = build("games")
    const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
    const highAt = (z: number) => {
      const above = new Vector3(middle.x + 0.02, 3, z)
      const ray = new Raycaster(above, new Vector3(0, -1, 0))
      return ray.intersectObject(new Mesh(shape))[0].point.y
    }
    const table = highAt(middle.z + 0.02)
    expect(table).toBeGreaterThan(0.55)
    expect(table).toBeLessThan(0.75)
    for (const way of [-1, 1]) {
      const seat = highAt(middle.z + way * 0.93)
      expect(seat).toBeGreaterThan(0.35)
      expect(seat).toBeLessThan(table)
    }
    const onBoard = corners.filter(
      ({ x, y, z }) =>
        y > table + 0.03 && Math.hypot(x - middle.x, z - middle.z) < 0.4,
    )
    expect(onBoard.length).toBeGreaterThan(0)
  })

  it("has a coat stand with coats at its top and umbrellas at its foot", () => {
    const { area, shape, corners, box } = build("coatstand")
    const middle = { x: area.x + area.width / 2, z: area.z + area.depth / 2 }
    expect(box.max.y).toBeGreaterThan(1.5)
    const widthAt = (low: number, high: number) =>
      2 *
      Math.max(
        ...corners
          .filter(({ y }) => y > low && y < high)
          .map(({ x, z }) => Math.hypot(x - middle.x, z - middle.z)),
      )
    expect(widthAt(0.8, 1.2)).toBeGreaterThan(0.4)
    expect(widthAt(0.3, 0.6)).toBeGreaterThan(0.3)
    // Each has a collar, and an opening down its front, in colours of their own.
    const colors = shape.getAttribute("color")
    const cloths = new Set(
      corners.flatMap(({ x, y, z }, i) =>
        y > 0.75 && y < 1.46 && Math.hypot(x - middle.x, z - middle.z) > 0.1
          ? [colors.getX(i) + 10 * colors.getY(i)]
          : [],
      ),
    )
    expect(cloths.size).toBeGreaterThanOrEqual(8)
    // Slim past the coats, so that the window behind it is still seen
    expect(widthAt(1.5, 1.75)).toBeLessThan(0.5)
  })

  it.each(["linens", "towels"] as const)(
    "has open shelves for %s, on which nothing is that nobody can take",
    (piece) => {
      const { area, shape, box } = build(piece)
      expect(box.max.y).toBeGreaterThan(1.4)
      // Its back is seen between the shelves, wherever there is stock at times.
      const back = area.z + 0.1
      for (const height of [0.3, 0.7, 1.1, 1.5])
        for (const share of [0.3, 0.7]) {
          const from = new Vector3(area.x + share * area.width, height, 9)
          const ray = new Raycaster(from, new Vector3(0, 0, -1))
          const [hit] = ray.intersectObject(new Mesh(shape))
          expect(hit.point.z).toBeLessThan(back)
        }
    },
  )

  it("has a washer and a dryer that are told apart, each with a round door to the front", () => {
    const [washer, dryer] = (["washer", "dryer"] as const).map(build)
    const colorAt = (piece: typeof washer, share: number, height: number) => {
      const { area, shape } = piece
      const from = new Vector3(area.x + share * area.width, height, 9)
      const ray = new Raycaster(from, new Vector3(0, 0, -1))
      const [hit] = ray.intersectObject(new Mesh(shape))
      const colors = shape.getAttribute("color")
      const i = hit.face!.a
      return [colors.getX(i), colors.getY(i), colors.getZ(i)].join()
    }
    for (const piece of [washer, dryer]) {
      // Low enough for the shelf on the wall over them
      expect(piece.box.max.y).toBeLessThan(1)
      expect(colorAt(piece, 0.5, 0.42)).not.toBe(colorAt(piece, 0.15, 0.1))
    }
    expect(colorAt(washer, 0.5, 0.42)).not.toBe(colorAt(dryer, 0.5, 0.42))
  })

  it("has a big bin for the street, far bigger than a trash can, with a lid", () => {
    const big = build("dumpster")
    const can = build("bin")
    const sizeOf = (box: Box3) => box.getSize(new Vector3())
    const [bigSize, canSize] = [sizeOf(big.box), sizeOf(can.box)]
    expect(bigSize.y).toBeGreaterThan(2 * canSize.y)
    expect(bigSize.y).toBeLessThan(1.3)
    // Nearly as wide and deep as its place, so that it is in reach as it looks
    expect(bigSize.x).toBeGreaterThan(0.85 * big.area.width)
    expect(bigSize.z).toBeGreaterThan(0.75 * big.area.depth)
  })

  it("has a towel rail with bars across to hang towels over, which one sees through", () => {
    const { box, area, corners } = build("rail")
    // Waist high, and across its place from side to side
    expect(box.max.y).toBeGreaterThan(0.8)
    expect(box.max.y).toBeLessThan(1.1)
    expect(box.max.x - box.min.x).toBeGreaterThan(0.6 * area.width)
    // Thin bars, not a solid block: little of it in the middle
    const middle = corners.filter(
      ({ x, y }) =>
        Math.abs(x - (area.x + area.width / 2)) < 0.2 && y > 0.2 && y < 0.5,
    )
    expect(middle.length).toBeLessThan(corners.length / 20)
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
