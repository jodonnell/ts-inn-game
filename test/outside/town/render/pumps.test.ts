import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { createMason, MOST_GLOW } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

/* The pumps and the posts between them, which one sees from all of the forecourt. */

const { things } = playedTownOf()
const all = (is: "fuelPump" | "canopyPost") =>
  things
    .filter(({ kind }) => kind === is)
    .map((thing) => {
      const m = createMason()
      let lamps = 0
      const tools: Tools = {
        ...{ m, shine: () => void (lamps += 1), sign: () => {} },
      }
      putThing(tools, thing, [])
      const shape = m.finish()!
      shape.computeBoundingBox()
      const { position, normal, tint } = shape.attributes
      const corners = Array.from({ length: position.count }, (_, i) => ({
        ...{ x: position.getX(i), y: position.getY(i), z: position.getZ(i) },
        ...{ glow: tint.getW(i) * MOST_GLOW, out: normal.getX(i) },
      }))
      return { thing, corners, lamps, shape, ...shape.boundingBox! }
    })

describe.each(["fuelPump", "canopyPost"] as const)("each %s", (kind) => {
  it("stands on its place, and is made of more than boxes", () => {
    for (const { thing, min, max, shape } of all(kind)) {
      const { x, y, width, depth } = thing
      expect(min.x).toBeGreaterThan(x - 0.05)
      expect(max.x).toBeLessThan(x + width + 0.05)
      expect(min.z).toBeGreaterThan(y - 0.05)
      expect(max.z).toBeLessThan(y + depth + 0.05)
      expect(shape.index!.count / 3).toBeGreaterThan(300)
    }
  })

  it("isn't quite like the next", () => {
    const some = all(kind).map(({ thing, corners }) =>
      corners.map(({ x, y, z }) =>
        [x - thing.x, y, z - thing.y].map((each) => each.toFixed(2)).join(),
      ),
    )
    expect(some[0]).not.toEqual(some[1])
  })
})

describe("each pump", () => {
  it("has a face that is lit towards who looks, at the height of their eyes, and a lamp of its own", () => {
    for (const { corners, lamps } of all("fuelPump")) {
      expect(lamps).toBeGreaterThan(0)
      const face = corners.filter(
        ({ glow, out, y }) => glow > 0.9 && out > 0.9 && y > 0.8 && y < 1.6,
      )
      const [ups, sides] = [face.map(({ y }) => y), face.map(({ z }) => z)]
      const long = (of: number[]) => Math.max(...of) - Math.min(...of)
      expect(long(ups) * long(sides)).toBeGreaterThan(0.12)
    }
  })

  it("has a globe over it, which is lit too, for it to be found from afar", () => {
    for (const { corners, max } of all("fuelPump"))
      expect(
        corners.filter(({ glow, y }) => glow > 0.4 && y > max.y - 0.35).length,
      ).toBeGreaterThan(40)
  })
})
