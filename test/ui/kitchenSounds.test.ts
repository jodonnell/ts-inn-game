import { describe, expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/* The toaster and the pan, as scripts/make-kitchen.mjs makes them. */

const peakOf = (samples: Float64Array | Float32Array | number[]) =>
  Array.from(samples).reduce((most, each) => Math.max(most, Math.abs(each)), 0)

it("has a toaster that pops at once, briefly, and is silent at its end", () => {
  const samples = listenTo("toaster")
  expect(samples.length / RATE).toBeLessThan(1)
  expect(peakOf(samples)).toBeGreaterThan(0.5)
  expect(peakOf(samples)).toBeLessThan(0.95)
  expect(peakOf(samples.slice(0, RATE / 10))).toBeGreaterThan(0.3)
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
})

it.each([
  ["a knife that comes down on a board", "chopping"],
  ["a hammer that drives in nails", "hammer"],
] as const)("has %s again and again, in a loop", (_, name) => {
  const samples = listenTo(name)
  expect(peakOf(samples)).toBeGreaterThan(0.3)
  expect(peakOf(samples)).toBeLessThan(0.95)
  const loudness = loudnessOf(samples)
  const half = Math.max(...loudness) / 2
  const blows = loudness.filter(
    (each, i) => each > half && (loudness[i - 1] ?? 0) <= half,
  )
  expect(blows.length).toBeGreaterThanOrEqual(6)
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.02)
})

describe.each(["frying", "sizzle"] as const)("the loop of %s", (name) => {
  const samples = listenTo(name)

  it("lasts for a few seconds, and is never clipped", () => {
    expect(samples.length / RATE).toBeGreaterThan(2)
    expect(samples.length / RATE).toBeLessThan(6)
    expect(peakOf(samples)).toBeGreaterThan(0.2)
    expect(peakOf(samples)).toBeLessThan(0.95)
  })

  it("goes on evenly, and starts over with no jump", () => {
    const loudness = loudnessOf(samples)
    const most = Math.max(...loudness)
    expect(Math.min(...loudness)).toBeGreaterThan(0.2 * most)
    const steps = samples.slice(1).map((each, i) => Math.abs(each - samples[i]))
    expect(Math.abs(samples[0] - samples.at(-1)!)).toBeLessThanOrEqual(
      Math.max(...steps),
    )
  })
})

it("tells ready eggs from raw ones: they sizzle higher", () => {
  const [raw, ready] = ["frying", "sizzle"].map((name) => {
    const samples = listenTo(name as "frying")
    return sharpnessOf(samples) / Math.max(...loudnessOf(samples))
  })
  expect(ready).toBeGreaterThan(1.4 * raw)
})
