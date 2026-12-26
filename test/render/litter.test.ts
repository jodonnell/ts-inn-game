import { describe, expect, it } from "vitest"
import { Box3, Vector3, type BufferAttribute } from "three"
import { areaOf } from "@/src/render/areas"
import {
  bagShape,
  bagsIn,
  bigBagShape,
  BIG_BIN_RIM,
  bagsInBigBin,
  BIN_RIM,
  CAN_RIM,
  rubbishIn,
} from "@/src/render/bins"
import { litterShape } from "@/src/render/litter"
import { FURNITURE } from "@/src/render/furniture"
import { join } from "@/src/shared/render/shapes"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { CONFIG } from "@/src/sim/config"
import { quietInn as innWorld } from "../quietInn"

const things = innWorld.rooms["room-1"].litter.map(
  (thing) => [thing.kind, areaOf(thing, CONFIG)] as const,
)

describe.each(things)("the %s on the floor", (kind, area) => {
  const shape = litterShape(kind, area)
  const places = shape.getAttribute("position") as BufferAttribute
  const { min, max } = new Box3().setFromBufferAttribute(places)

  it("fills its place, as that is what one can reach", () => {
    for (const [low, high, from, size] of [
      [min.x, max.x, area.x, area.width],
      [min.z, max.z, area.z, area.depth],
    ]) {
      expect(low).toBeGreaterThanOrEqual(from)
      expect(high).toBeLessThanOrEqual(from + size)
      expect(high - low).toBeGreaterThan(0.75 * size)
    }
  })

  it("lies on any rug, too low to look like something to walk around", () => {
    expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
    expect(min.y).toBeLessThan(RUG_HEIGHT + 0.02)
    expect(max.y).toBeLessThan(0.3)
    // But high enough to be seen as a thing, and not as part of the floor
    expect(max.y).toBeGreaterThan(0.1)
    expect(places.count / 3).toBeLessThan(3000)
  })
})

it("is large enough to be seen in a dark room", () => {
  for (const [kind, { width, depth }] of things)
    expect(Math.hypot(width, depth), kind).toBeGreaterThan(0.85)
  const tray = things.find(([kind]) => kind === "tray")![1]
  expect(tray.width).toBeGreaterThanOrEqual(1.2)
})

describe("a bin", () => {
  const area = areaOf(innWorld.rooms["room-1"].bin!, CONFIG)
  const boxOf = (shape: ReturnType<typeof join>) =>
    new Box3().setFromBufferAttribute(
      shape.getAttribute("position") as BufferAttribute,
    )
  const can = boxOf(join(FURNITURE.bin(area)))
  const tops = Array.from({ length: CONFIG.binHolds }, (_, index) => {
    const shape = rubbishIn(area, index + 1, CONFIG.binHolds)
    return boxOf(shape)
  })

  it("is a small can, open at the top, about as high as a knee", () => {
    expect(can.max.y).toBeCloseTo(BIN_RIM, 1)
    expect(BIN_RIM).toBeGreaterThan(0.35)
    expect(BIN_RIM).toBeLessThan(0.6)
    expect(can.max.x - can.min.x).toBeLessThan(0.75)
  })

  it("shows the rubbish in it higher the more there is, inside it", () => {
    tops.forEach((box, index) => {
      expect(box.min.x).toBeGreaterThanOrEqual(can.min.x)
      expect(box.max.x).toBeLessThanOrEqual(can.max.x)
      expect(box.min.z).toBeGreaterThanOrEqual(can.min.z)
      expect(box.max.z).toBeLessThanOrEqual(can.max.z)
      if (index > 0) expect(box.max.y).toBeGreaterThan(tops[index - 1].max.y)
    })
    // Only a little is seen of one thing, and a full one heaps over its rim.
    expect(tops[0].max.y).toBeLessThan(BIN_RIM)
    expect(tops.at(-1)!.max.y).toBeGreaterThan(BIN_RIM)
    expect(tops.at(-1)!.max.y).toBeLessThan(BIN_RIM + 0.15)
  })
})

describe("a bag of rubbish", () => {
  const { width, height } = CONFIG.bagSize
  const area = areaOf({ x: 0, y: 0, width, height }, CONFIG)
  const shape = bagShape(area)
  const places = shape.getAttribute("position") as BufferAttribute
  const { min, max } = new Box3().setFromBufferAttribute(places)

  it("fills its place, as that is what one can reach", () => {
    for (const [low, high, from, size] of [
      [min.x, max.x, area.x, area.width],
      [min.z, max.z, area.z, area.depth],
    ]) {
      expect(low).toBeGreaterThanOrEqual(from)
      expect(high).toBeLessThanOrEqual(from + size)
      expect(high - low).toBeGreaterThan(0.75 * size)
    }
  })

  it("stands on the floor, higher than the litter and lower than a bin", () => {
    expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
    expect(min.y).toBeLessThan(RUG_HEIGHT + 0.02)
    expect(max.y).toBeGreaterThan(0.3)
    expect(max.y).toBeLessThan(BIN_RIM)
    expect(places.count / 3).toBeLessThan(3000)
  })
})

const sizedBox = (shape: ReturnType<typeof join>) =>
  new Box3().setFromBufferAttribute(
    shape.getAttribute("position") as BufferAttribute,
  )

describe("a big bag", () => {
  const areaFor = ({ width, height }: { width: number; height: number }) =>
    areaOf({ x: 0, y: 0, width, height }, CONFIG)
  const area = areaFor(CONFIG.bigBagSize)
  const shape = bigBagShape(area)
  const { min, max } = sizedBox(shape)

  it("fills its place, on the floor", () => {
    for (const [low, high, from, size] of [
      [min.x, max.x, area.x, area.width],
      [min.z, max.z, area.z, area.depth],
    ]) {
      expect(low).toBeGreaterThanOrEqual(from)
      expect(high).toBeLessThanOrEqual(from + size)
      expect(high - low).toBeGreaterThan(0.75 * size)
    }
    expect(min.y).toBeGreaterThanOrEqual(RUG_HEIGHT)
    expect(min.y).toBeLessThan(RUG_HEIGHT + 0.02)
    expect(shape.getAttribute("position").count / 3).toBeLessThan(3000)
  })

  it("is clearly larger than a bag, every way", () => {
    const small = sizedBox(bagShape(areaFor(CONFIG.bagSize)))
    const [big, other] = [new Box3(min, max), small].map((box) =>
      box.getSize(new Vector3()),
    )
    expect(big.x).toBeGreaterThan(1.25 * other.x)
    expect(big.z).toBeGreaterThan(1.25 * other.z)
    expect(big.y).toBeGreaterThan(1.4 * other.y)
  })
})

describe("the big can in the supply closet", () => {
  const { can: place } = innWorld.rooms["supply-closet"]
  const area = areaOf(place!, CONFIG)
  const can = sizedBox(join(FURNITURE.can(area)))
  const tops = Array.from({ length: CONFIG.canHolds }, (_, index) =>
    sizedBox(bagsIn(area, index + 1, CONFIG.canHolds)),
  )

  it("is much larger than a room's bin", () => {
    const bin = sizedBox(
      join(FURNITURE.bin(areaOf(innWorld.rooms["room-1"].bin!, CONFIG))),
    )
    const [large, small] = [can, bin].map((box) => box.getSize(new Vector3()))
    expect(large.y).toBeGreaterThan(1.5 * small.y)
    expect(large.x).toBeGreaterThan(1.7 * small.x)
  })

  it("shows the bags in it higher the more there are, up over its rim once it is full", () => {
    tops.forEach((box, index) => {
      expect(box.min.x).toBeGreaterThanOrEqual(can.min.x)
      expect(box.max.x).toBeLessThanOrEqual(can.max.x)
      expect(box.min.z).toBeGreaterThanOrEqual(can.min.z)
      expect(box.max.z).toBeLessThanOrEqual(can.max.z)
      if (index > 0)
        expect(box.max.y).toBeGreaterThan(tops[index - 1].max.y + 0.01)
    })
    expect(tops[0].max.y).toBeLessThan(CAN_RIM)
    // But high enough for the camera to see it in there
    expect(tops[0].max.y).toBeGreaterThan(CAN_RIM / 2)
    expect(tops.at(-1)!.max.y).toBeGreaterThan(CAN_RIM + 0.1)
    expect(tops.at(-1)!.max.y).toBeLessThan(CAN_RIM + 0.4)
  })
})

describe("the big bin in the street", () => {
  const area = areaOf(innWorld.rooms.street.dumpster!, CONFIG)
  const bin = sizedBox(join(FURNITURE.dumpster(area)))
  const { binHolds } = CONFIG.garbage
  const tops = Array.from({ length: binHolds }, (_, index) =>
    sizedBox(bagsInBigBin(area, index + 1, binHolds)),
  )

  it("shows the bags in it higher the more there are, up over its rim once it is full", () => {
    tops.forEach((box, index) => {
      expect(box.min.x).toBeGreaterThanOrEqual(bin.min.x)
      expect(box.max.x).toBeLessThanOrEqual(bin.max.x)
      expect(box.min.z).toBeGreaterThanOrEqual(bin.min.z)
      expect(box.max.z).toBeLessThanOrEqual(bin.max.z)
      if (index > 0)
        expect(box.max.y).toBeGreaterThan(tops[index - 1].max.y + 0.01)
    })
    expect(tops[0].max.y).toBeLessThan(BIG_BIN_RIM)
    expect(tops[0].max.y).toBeGreaterThan(BIG_BIN_RIM / 2)
    expect(tops.at(-1)!.max.y).toBeGreaterThan(BIG_BIN_RIM + 0.1)
    expect(tops.at(-1)!.max.y).toBeLessThan(BIG_BIN_RIM + 0.5)
  })
})
