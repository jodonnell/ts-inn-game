import { expect, it } from "vitest"
import { listenTo, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * What picking something up sounds like, that scripts/make-rustle.mjs makes.
 */

it("is short and soft, and silent at both ends", () => {
  const samples = listenTo("rustle")
  expect(samples.length / RATE).toBeGreaterThan(0.15)
  expect(samples.length / RATE).toBeLessThan(0.4)
  for (const each of [samples[0], ...samples.slice(-RATE / 100)]) {
    expect(Math.abs(each)).toBeLessThan(0.005)
  }
  const peak = samples.reduce((top, each) => Math.max(top, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.8)
  // Cloth, and no hiss
  expect(sharpnessOf(samples)).toBeLessThan(
    sharpnessOf(listenTo("thunderclap")),
  )
})
