import { expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The rain that scripts/make-rain.mjs makes, which plays over and over: what can
 * be told about it without listening.
 */

const samples = listenTo("rain")
const jumps = samples.map((each, i) => Math.abs(each - samples.at(i - 1)!))

it("lasts a few seconds, and is never clipped", () => {
  expect(samples.length / RATE).toBeGreaterThan(4)
  expect(samples.length / RATE).toBeLessThan(10)
  const peak = samples.reduce((most, each) => Math.max(most, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})

it("goes on from its end to its start without a click or a gap", () => {
  const usual = jumps.slice(1).reduce((most, each) => Math.max(most, each))
  expect(jumps[0]).toBeLessThan(usual / 2)
  // Half a second either side of where it starts over is as loud as the rest.
  const around = loudnessOf([
    ...samples.slice(-RATE / 2),
    ...samples.slice(0, RATE / 2),
  ])
  const all = loudnessOf(samples)
  expect(Math.min(...around)).toBeGreaterThanOrEqual(0.8 * Math.min(...all))
  expect(Math.max(...around)).toBeLessThanOrEqual(1.25 * Math.max(...all))
})

it("is steady, with nothing in it to notice each time it comes round", () => {
  const loudness = loudnessOf(samples)
  const mean = loudness.reduce((sum, each) => sum + each) / loudness.length
  expect(Math.max(...loudness)).toBeLessThan(1.5 * mean)
  expect(Math.min(...loudness)).toBeGreaterThan(0.6 * mean)
})

it("is a soft wash, and no hiss", () => {
  // White noise is 1.4 times as sharp as it is loud.
  expect(sharpnessOf(samples)).toBeLessThan(
    0.7 * Math.max(...loudnessOf(samples)),
  )
})
