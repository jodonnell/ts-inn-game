import { expect, it } from "vitest"
import { lakesideAt } from "@/src/outside/town/sim/map/lakeside"

type Spot = Readonly<{ x: number; y: number }>

it("goes into any map, all of it as far as its corner", () => {
  const [one, other] = [lakesideAt({ x: 0, y: 0 }), lakesideAt({ x: 7, y: 40 })]
  const spotsOf = (all: ReturnType<typeof lakesideAt>): readonly Spot[] => [
    ...[...all.ground, ...all.things, ...all.posts, ...all.solids],
    ...[...all.water, ...all.starts, all.door],
    ...all.places.flatMap(({ area, at }) => [area, at]),
  ]
  const [here, there] = [spotsOf(one), spotsOf(other)]
  expect(there).toHaveLength(here.length)
  here.forEach(({ x, y }, i) => {
    expect(there[i].x - x).toBeCloseTo(7)
    expect(there[i].y - y).toBeCloseTo(40)
  })
  expect(other.lakeside).toEqual({ x: 7, y: 40 })
})
