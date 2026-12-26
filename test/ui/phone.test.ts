import { describe, expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The buzz of a text that scripts/make-buzz.mjs makes.
 */

describe("the buzz of a text", () => {
  const samples = listenTo("buzz")
  const loudness = loudnessOf(samples)
  const most = Math.max(...loudness)

  it("is over within a second, and silent at both ends", () => {
    expect(samples.length / RATE).toBeGreaterThan(0.5)
    expect(samples.length / RATE).toBeLessThan(1)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)]) {
      expect(Math.abs(each)).toBeLessThan(0.005)
    }
  })

  it("is two short buzzes, with a moment between them", () => {
    const isOn = loudness.map((each) => each > 0.3 * most)
    const starts = isOn.filter((on, i) => on && !isOn[i - 1])
    expect(starts).toHaveLength(2)
  })

  it("is soft: never clipped, and far duller than thunder", () => {
    const peak = samples.reduce((top, each) => Math.max(top, Math.abs(each)))
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThan(0.8)
    expect(sharpnessOf(samples)).toBeLessThan(
      0.5 * sharpnessOf(listenTo("thunderclap")),
    )
  })
})
