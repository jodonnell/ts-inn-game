import { expect, it } from "vitest"
import { huntingAt } from "@/src/outside/combat/sim/raid/hunting"
import { isUnaware } from "@/src/outside/combat/sim/raid/moods"
import { RAID } from "@/src/outside/combat/sim/raid/numbers"
import { TURN } from "@/src/outside/combat/sim/yard/geometry"
import { stepStreet } from "@/src/outside/town/sim/stepStreet"
import { FIELD, street as aStreet, withFoe } from "./field"

it("has who hunts in the street notice somebody sooner in a surge", () => {
  const street = aStreet()
  const { ann } = street.yard.fighters
  const place = { x: ann.x + 0.6 * RAID.foes.sight.far, y: ann.y }
  const foe = {
    mind: huntingAt(place, 0),
    kind: "clay",
    way: TURN / 2,
  } as const
  const noticesAfter = (isSurge: boolean) => {
    let now = withFoe(street, place, foe)
    for (let step = 0; step < 200; step += 1) {
      now = stepStreet(FIELD, now, step, {}, isSurge)
      if (!isUnaware(now.yard.foes.foe)) return step
    }
    return Infinity
  }
  expect(noticesAfter(true)).toBeLessThan(noticesAfter(false))
})
