import { expect, it } from "vitest"
import { cloudsIn } from "@/src/shared/render/clouds"

it("is sunny without rain, and all grey in any that falls hard", () => {
  expect(cloudsIn(0)).toBe(0)
  for (const rain of [0.5, 0.85, 1]) expect(cloudsIn(rain)).toBe(1)
})

it("clouds over as the rain begins", () => {
  const all = [0, 0.05, 0.1, 0.2, 0.3].map(cloudsIn)
  all.slice(1).forEach((next, i) => expect(next).toBeGreaterThan(all[i]))
})
