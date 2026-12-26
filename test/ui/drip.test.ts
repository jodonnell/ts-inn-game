import { expect, it } from "vitest"
import { listenTo, RATE } from "../shared/ui/listening"

it("is a short plink that starts at once, and ends in silence", () => {
  const samples = listenTo("drip")
  expect(samples.length / RATE).toBeLessThan(0.5)
  const loudest = (part: ArrayLike<number>) =>
    Array.from(part).reduce((most, each) => Math.max(most, Math.abs(each)), 0)
  expect(loudest(samples.slice(0, 0.05 * RATE))).toBeGreaterThan(0.4)
  expect(loudest(samples)).toBeLessThanOrEqual(1)
  expect(loudest(samples.slice(-RATE / 100))).toBeLessThan(0.02)
})
