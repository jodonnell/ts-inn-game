import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { createMason } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import type { Sign } from "@/src/outside/town/render/signs"
import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { playedTownOf } from "@/src/outside/town/sim/theMap"

const { things } = playedTownOf()
const built = (kind: ThingKind) => {
  const thing = things.find((each) => each.kind === kind)!
  const m = createMason()
  let lamps = 0
  const written: Readonly<{ sign: Sign; high: number; wide: number }>[] = []
  const tools: Tools = {
    ...{ m, shine: () => void (lamps += 1) },
    sign: (sign, _at, [wide, high]) => void written.push({ sign, high, wide }),
  }
  putThing(tools, thing, [])
  const shape = m.finish()!
  shape.computeBoundingBox()
  return { thing, shape, written, lamps, ...shape.boundingBox! }
}

describe.each(["booth", "stump", "dumpster"] as const)("the %s", (kind) => {
  it("stands on its place, and is made of more than boxes", () => {
    const { thing, shape, min, max } = built(kind)
    const { x, y, width, depth } = thing
    // A bag beside it, or a root, is soft: one steps on it.
    const out = 0.45
    expect(min.x).toBeGreaterThan(x - out)
    expect(max.x).toBeLessThan(x + width + out)
    expect(min.z).toBeGreaterThan(y - out)
    expect(max.z).toBeLessThan(y + depth + out)
    expect(shape.index!.count / 3).toBeGreaterThan(300)
  })
})

describe.each(["arrowSign", "carvedSign"] as const)("the wooden %s", (kind) => {
  it("can be read by night: large, light on dark, and with a lamp before it", () => {
    const { written, lamps } = built(kind)
    expect(lamps).toBeGreaterThan(0)
    expect(written.length).toBeGreaterThan(1)
    for (const { sign, high } of written) {
      const lines = sign.text.en.split("|").length
      expect(high / lines).toBeGreaterThan(0.28)
      const light = (color: string) =>
        [1, 3, 5].reduce(
          (sum, at) => sum + parseInt(color.slice(at, at + 2), 16),
          0,
        )
      expect(light(sign.ink)).toBeGreaterThan(2.5 * light(sign.board!))
    }
  })
})

describe("the streetlight", () => {
  it("has a hood over what glows, so that no light goes up into the sky", () => {
    const { shape } = built("streetlight")
    const { normal, tint } = shape.attributes
    const glowing = Array.from({ length: normal.count }, (_, i) => i).filter(
      (i) => tint.getW(i) > 0.1,
    )
    expect(glowing.length).toBeGreaterThan(0)
    for (const i of glowing) expect(normal.getY(i)).toBeLessThan(0.5)
  })
})
