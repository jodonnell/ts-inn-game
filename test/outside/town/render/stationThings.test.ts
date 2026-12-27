import { describe, expect, it } from "vitest"
import type { Tools } from "@/src/outside/town/render/building"
import { createMason } from "@/src/outside/town/render/mason"
import { putThing } from "@/src/outside/town/render/putThing"
import type { TownThing } from "@/src/outside/town/sim/map/kinds"
import { planOf } from "@/src/outside/town/sim/map/plans"

/* What stands in the station and about it: the shop, the garage and the yard behind. */

const { things, houses } = planOf()
const station = houses.find(({ id }) => id === "gasStation")!
const near = things.filter(
  ({ x, y, kind }) =>
    x > station.x - 3 &&
    x < station.x + station.width + 3 &&
    y > station.y - 6 &&
    y < station.y + station.depth + 16 &&
    !["pine", "woods", "postbox", "fern"].includes(kind),
)
const built = (thing: TownThing, inTown = houses) => {
  const m = createMason()
  let lamps = 0
  const tools: Tools = {
    ...{ m, shine: () => void (lamps += 1), sign: () => {} },
  }
  putThing(tools, thing, inTown)
  const shape = m.finish()!
  shape.computeBoundingBox()
  return { shape, lamps, ...shape.boundingBox! }
}
const inYard = near.filter(({ y }) => y < station.y - 2)
const within = near.filter(
  ({ x, y }) =>
    x > station.x &&
    x < station.x + station.width &&
    y > station.y &&
    y < station.y + station.depth,
)
/** The wall between the shop and the garage */
const between = station.walls![0].x
const inShop = within.filter(({ x }) => x < between)
const inGarage = within.filter(({ x }) => x >= between)
const atWalls = near.filter(({ kind }) =>
  ["iceBox", "bin", "logPile"].includes(kind),
)
const atRoad = near.filter(({ kind }) => kind === "priceSign")
const wrecks = inYard.filter(({ kind }) => kind === "car" || kind === "van")

describe("what stands at the station", () => {
  it.each([
    ["the yard", inYard],
    ["the road", atRoad],
    ["front", atWalls],
    ["the shop", inShop],
    ["the garage", inGarage],
  ])("in %s stays on its place, and is made of more than boxes", (_, own) => {
    expect(own.length).toBeGreaterThan(0)
    for (const thing of own) {
      const { shape } = built(thing)
      const { x, y, width, depth, kind } = thing
      const about = `${kind} at ${x}, ${y}`
      // A sign may be wider than its posts, over the heads of all.
      const { position } = shape.attributes
      const low = Array.from({ length: position.count }, (_, i) => i).filter(
        (i) => position.getY(i) < 1.2,
      )
      const [xs, zs] = [
        low.map((i) => position.getX(i)),
        low.map((i) => position.getZ(i)),
      ]
      expect(Math.min(...xs), about).toBeGreaterThan(x - 0.2)
      expect(Math.max(...xs), about).toBeLessThan(x + width + 0.2)
      expect(Math.min(...zs), about).toBeGreaterThan(y - 0.2)
      expect(Math.max(...zs), about).toBeLessThan(y + depth + 0.2)
      expect(shape.index!.count / 3, about).toBeGreaterThan(200)
    }
  })

  it("is as high as it was, for it to hide no more and be seen as well", () => {
    const highs = { fridge: 1.7, shelf: 1.67, shopCounter: 0.93, van: 1.76 }
    for (const [kind, high] of Object.entries(highs)) {
      const { max } = built(near.find((each) => each.kind === kind)!)
      expect(max.y, kind).toBeGreaterThan(high * 0.75)
      expect(max.y, kind).toBeLessThan(high + 0.45)
    }
  })
})

describe("the inside of the station", () => {
  it("has its shelves half empty, with many things of many colours on them", () => {
    for (const kind of ["shelf", "fridge", "shopCounter", "workbench"]) {
      const { tint } = built(within.find((each) => each.kind === kind)!).shape
        .attributes
      const colors = new Set(
        Array.from({ length: tint.count }, (_, i) =>
          [tint.getX(i), tint.getY(i), tint.getZ(i)].join(),
        ),
      )
      expect(colors.size, kind).toBeGreaterThan(14)
    }
  })

  it("has light behind the glass of its fridges, but nothing that dazzles", () => {
    const { lamps } = built(inShop.find(({ kind }) => kind === "fridge")!)
    expect(lamps).toBeGreaterThan(0)
  })
})

describe("a wreck in the yard", () => {
  it("is told from a car that still drives: it has no light on, and hardly shines", () => {
    expect(wrecks.length).toBe(2)
    for (const wreck of wrecks) {
      const { shape, lamps } = built(wreck)
      expect(lamps).toBe(0)
      // The same kind, where cars are parked
      const parked = built({ ...wreck, x: 43, y: 28 })
      const shines = ({ attributes: { kind } }: typeof shape) => {
        let many = 0
        for (let i = 0; i < kind.count; i += 1)
          if (kind.getY(i) > 0.7 * 255) many += 1
        return many / kind.count
      }
      expect(shines(parked.shape)).toBeGreaterThan(0.4)
      expect(shines(shape)).toBeLessThan(0.15)
    }
  })
})
