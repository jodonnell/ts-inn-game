import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { sceneryOf } from "@/src/outside/town/render/scenery"
import { buildHouse } from "@/src/outside/town/render/houses"
import type { Lamp } from "@/src/outside/town/render/lampMap"
import { buildInn } from "@/src/outside/town/render/home"
import { dressLakeside } from "@/src/outside/town/render/lakeside"
import { createMason } from "@/src/outside/town/render/mason"
import { makerOf, putThing } from "@/src/outside/town/render/putThing"
import type { Sign } from "@/src/outside/town/render/signs"
import { LOW, TALL } from "@/src/outside/town/sim/map/kinds"
import { townOn } from "@/src/outside/town/sim/map/town"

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

it("has a look for every kind of thing there is", () => {
  for (const kind of [...LOW, ...TALL])
    expect(makerOf(kind, false), kind).toBeDefined()
})

describe.each([undefined, "old", "refuge"] as const)("the town (%s)", (map) => {
  const { plan, things: all } = townOn(0, map)

  it("is drawn about where the rules have it", () => {
    const things = [...all, ...plan.bars.map(({ thing }) => thing)]
    // The cable of the generator goes far.
    for (const thing of things.filter(({ kind }) => kind !== "generator")) {
      const { m, tools } = workshop()
      putThing(tools, thing, plan.houses)
      const shape = m.finish()
      if (!shape) throw new Error(`Nothing is drawn of ${thing.kind}`)
      shape.computeBoundingBox()
      const { min, max } = shape.boundingBox!
      expect(Number.isFinite(min.x + max.y + min.z), thing.kind).toBe(true)
      const middle = [(min.x + max.x) / 2, (min.z + max.z) / 2]
      const [x, z] = [thing.x + thing.width / 2, thing.y + thing.depth / 2]
      expect(
        Math.abs(middle[0] - x),
        `${thing.kind} ${thing.x} ${thing.y}`,
      ).toBeLessThan(1.6)
      expect(
        Math.abs(middle[1] - z),
        `${thing.kind} ${thing.x} ${thing.y}`,
      ).toBeLessThan(1.6)
    }
  })

  const { tools, lamps, signs } = workshop()
  plan.houses.forEach((house, i) => buildHouse(tools, house, i))
  const { dressing, dressHouses } = sceneryOf(plan)
  for (const { make } of dressing) make(tools)
  dressHouses(tools)
  const { x, y: z } = townOn(0).plan.lakeside
  tools.m.at({ x, z }, () => {
    dressLakeside(tools)
    buildInn(tools)
  })

  it("has all that is written in both languages, in as many lines", () => {
    expect(signs.length).toBeGreaterThan(map === "old" ? 20 : 4)
    for (const { text } of signs) {
      expect(text.en && text.es).toBeTruthy()
      expect(text.es.split("|").length, text.en).toBe(text.en.split("|").length)
    }
  })

  it("has all its lamps on the map", () => {
    for (const { x, z } of lamps) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(plan.size.width)
      expect(z).toBeGreaterThan(0)
      expect(z).toBeLessThan(plan.size.depth)
    }
  })
})
