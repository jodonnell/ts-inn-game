import { expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The strokes of a wet mop that scripts/make-mopping.mjs makes, which play over
 * and over: what can be told about them without listening.
 */

const samples = listenTo("mopping")
const loudness = loudnessOf(samples)

it("lasts for a few strokes, and is never clipped", () => {
  expect(samples.length / RATE).toBeGreaterThan(2)
  expect(samples.length / RATE).toBeLessThan(6)
  const peak = samples.reduce((most, each) => Math.max(most, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})

it("starts over without a click", () => {
  for (const each of [samples[0], samples.at(-1)!])
    expect(Math.abs(each)).toBeLessThan(0.005)
})

it("goes to and fro, and is heard within the first moment", () => {
  const most = Math.max(...loudness)
  expect(Math.min(...loudness)).toBeLessThan(0.5 * most)
  expect(Math.max(...loudness.slice(0, 3))).toBeGreaterThan(0.5 * most)
  // Every stroke about as loud
  const half = Math.floor(loudness.length / 2)
  const [one, two] = [loudness.slice(0, half), loudness.slice(half)]
  expect(Math.max(...one) / Math.max(...two)).toBeGreaterThan(0.6)
  expect(Math.max(...one) / Math.max(...two)).toBeLessThan(1.6)
})

it("is wet cloth, and no hiss", () => {
  // White noise is 1.4 times as sharp as it is loud.
  expect(sharpnessOf(samples)).toBeLessThan(0.5 * Math.max(...loudness))
})
