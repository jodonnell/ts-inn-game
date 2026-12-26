import { describe, expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * What is heard of the bar, that scripts/make-bar.mjs makes: what can be told about it
 * without listening.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((most, each) => Math.max(most, Math.abs(each)), 0)

describe.each([
  ["murmur", 6, 14],
  ["tune", 15, 40],
  ["pour", 1, 5],
  ["shaker", 0.5, 4],
] as const)("the %s", (name, least, most) => {
  const samples = listenTo(name)

  it("plays over and over, without a click between, and is never clipped", () => {
    const seconds = samples.length / RATE
    expect(seconds).toBeGreaterThan(least)
    expect(seconds).toBeLessThan(most)
    const jumps = samples.map((each, i) => Math.abs(each - samples.at(i - 1)!))
    expect(jumps[0]).toBeLessThan(0.75 * peakOf(jumps))
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.95)
  })
})

it("has a glass that clinks at once, and is soon silent", () => {
  const loudness = loudnessOf(listenTo("clink"))
  expect(loudness[0]).toBe(Math.max(...loudness))
  expect(loudness.at(-1)!).toBeLessThan(0.1 * loudness[0])
  expect(loudness.length).toBeLessThan(10)
})

it("has people murmur low, so that it covers nothing", () => {
  const samples = listenTo("murmur")
  expect(sharpnessOf(samples)).toBeLessThan(
    0.35 * Math.max(...loudnessOf(samples)),
  )
})
