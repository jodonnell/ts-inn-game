import { expect, it } from "vitest"
import { HOURS } from "@/src/shared/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"

it("has a day begin and end once, one after the other", () => {
  const { lightens, dawn, morning, day, dims, dusk, night } = HOURS
  const all = [lightens, dawn, morning, day, dims, dusk, night]
  expect(all).toEqual(all.toSorted((a, b) => a - b))
  expect(new Set(all).size).toBe(all.length)
  expect(all[0]).toBeGreaterThan(0)
  expect(night).toBeLessThan(MINUTES_PER_DAY)
})
