import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { createMason } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import type { Sign } from "@/src/outside/town/render/signs"
import type { ThingKind } from "@/src/outside/town/sim/map/kinds"
import { townOn } from "@/src/outside/town/sim/map/town"

const { things } = townOn(0)
const built = (kind: ThingKind) => {
  const thing = things.find((each) => each.kind === kind)!
  const m = createMason()
  const written: Readonly<{ sign: Sign; high: number; wide: number }>[] = []
  const tools: Tools = {
    ...{ m, shine: () => {} },
    sign: (sign, _at, [wide, high]) => void written.push({ sign, high, wide }),
  }
  putThing(tools, thing, [])
  const shape = m.finish()!
  shape.computeBoundingBox()
  return { thing, shape, written, ...shape.boundingBox! }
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
