import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/render/town/building"
import { DRESSING, dressHouses } from "@/src/render/town/dressing"
import { buildHouse } from "@/src/render/town/houses"
import type { Lamp } from "@/src/render/town/lampMap"
import { createMason } from "@/src/render/town/mason"
import { makerOf, putThing } from "@/src/render/town/putThing"
import type { Sign } from "@/src/render/town/signs"
import { BARS } from "@/src/sim/town/map/bars"
import { SIZE } from "@/src/sim/town/map/ground"
import { HOUSES } from "@/src/sim/town/map/houses"
import { LOW, TALL } from "@/src/sim/town/map/kinds"
import { townOn } from "@/src/sim/town/map/town"

/** What builds, and keeps what it was told to write and to light. */
const workshop = () => {
  const m = createMason()
  const lamps: Pick<Lamp, "x" | "z">[] = []
  const signs: Sign[] = []
  const tools: Tools = {
    m,
    shine(at) {
      const [x, , z] = m.placeOf(at)
      lamps.push({ x, z })
    },
    sign: (sign) => void signs.push(sign),
  }
  return { m, tools, lamps, signs }
}

describe("what stands in the town", () => {
  it("has a look for every kind of thing there is", () => {
    for (const kind of [...LOW, ...TALL])
      expect(makerOf(kind, false), kind).toBeDefined()
  })

  it("is drawn about where the rules have it", () => {
    const things = [...townOn(0).things, ...BARS.map(({ thing }) => thing)]
    // The cable of the generator goes far.
    for (const thing of things.filter(({ kind }) => kind !== "generator")) {
      const { m, tools } = workshop()
      putThing(tools, thing)
      const shape = m.finish()
      if (!shape) throw new Error(`Nothing is drawn of ${thing.kind}`)
      shape.computeBoundingBox()
      const { min, max } = shape.boundingBox!
      expect(Number.isFinite(min.x + max.y + min.z), thing.kind).toBe(true)
      const middle = [(min.x + max.x) / 2, (min.z + max.z) / 2]
      const [x, z] = [thing.x + thing.width / 2, thing.y + thing.depth / 2]
      expect(Math.abs(middle[0] - x), thing.kind).toBeLessThan(1.6)
      expect(Math.abs(middle[1] - z), thing.kind).toBeLessThan(1.6)
    }
  })
})

describe("what is written and lit in the town", () => {
  const { tools, lamps, signs } = workshop()
  HOUSES.forEach((house, i) => buildHouse(tools, house, i))
  for (const { make } of DRESSING) make(tools)
  dressHouses(tools)

  it("is in both languages, in as many lines", () => {
    expect(signs.length).toBeGreaterThan(20)
    for (const { text } of signs) {
      expect(text.en && text.es).toBeTruthy()
      expect(text.es.split("|").length, text.en).toBe(text.en.split("|").length)
    }
  })

  it("has all its lamps on the map", () => {
    for (const { x, z } of lamps) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(SIZE.width)
      expect(z).toBeGreaterThan(0)
      expect(z).toBeLessThan(SIZE.depth)
    }
  })
})
