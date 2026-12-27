import { expect, it } from "vitest"
import { listenTo, RATE, sharpnessOf } from "../../../../shared/ui/listening"

/* Who sleeps, as scripts/make-snore.mjs makes it. */

const snore = listenTo("snore")
/** How loud it is on average, between two moments in seconds. */
const loudness = (from: number, to: number) => {
  const part = snore.slice(from * RATE, to * RATE)
  return Math.sqrt(part.reduce((sum, each) => sum + each ** 2, 0) / part.length)
}

it("is one breath, never clipped, and silent at both ends", () => {
  const seconds = snore.length / RATE
  expect(seconds).toBeGreaterThan(1.5)
  expect(seconds).toBeLessThan(3)
  for (const each of [snore[0], ...snore.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.005)
  const peak = snore.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.8)
})

it("goes in with a rattle, and out softer after a pause", () => {
  const taken = loudness(0.2, 0.7)
  const given = loudness(1.5, 2)
  expect(loudness(1.1, 1.25)).toBeLessThan(given / 4)
  expect(given).toBeLessThan(taken)
})

it("is soft, with nothing sharp in it", () => {
  expect(sharpnessOf(snore)).toBeLessThan(sharpnessOf(listenTo("squeak")))
})
