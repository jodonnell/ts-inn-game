import { describe, expect, it } from "vitest"
import { Box3, type BufferAttribute } from "three"
import { areaOf } from "@/src/render/areas"
import { BIN_RIM, bagShape, litterShape, rubbishIn } from "@/src/render/litter"
import { FURNITURE } from "@/src/render/furniture"
import { join } from "@/src/render/shapes"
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
    expect(can.max.x - can.min.x).toBeLessThan(0.75 * area.width)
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
