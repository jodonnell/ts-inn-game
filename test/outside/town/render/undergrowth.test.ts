import { expect, it } from "vitest"
import { fernsIn, leftOnRoad } from "@/src/outside/town/render/undergrowth"
import { planOf } from "@/src/outside/town/sim/map/plans"
import { isInPiece } from "@/src/outside/town/sim/map/places"

const plan = planOf()

it("has ferns all over the forest, and none on a way, in a house or in a thing", () => {
  const ferns = fernsIn(plan)
  expect(ferns.length).toBeGreaterThan(150)
  const { y } = plan.lakeside
  expect(ferns.filter(({ z }) => z > y).length).toBeGreaterThan(30)
  const ways = plan.ground.filter(({ is }) => is !== "moss" && is !== "grass")
  for (const { x, z } of ferns) {
    const at = { x, y: z }
    for (const each of [
      ...ways,
      ...plan.houses,
      ...plan.solids,
      ...plan.things,
    ])
      expect(isInPiece(each, at)).toBe(false)
  }
})

it("has the road tell what happened: something lies there, on the road alone", () => {
  const { area } = plan.places.find(({ id }) => id === "highway")!
  const all = leftOnRoad(plan)
  expect(all.length).toBeGreaterThan(20)
  for (const { x, z } of all) expect(isInPiece(area, { x, y: z })).toBe(true)
})
