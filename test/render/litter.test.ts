import { describe, expect, it } from "vitest"
import { Box3, type BufferAttribute } from "three"
import { areaOf } from "@/src/render/areas"
import { litterShape } from "@/src/render/litter"
import { RUG_HEIGHT } from "@/src/render/rugs"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"

const things = innWorld.rooms["room-2"].litter.map(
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
