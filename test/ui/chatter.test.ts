import { describe, expect, it } from "vitest"
import { listenTo, RATE } from "../shared/ui/listening"

/*
 * The wind-up teeth that scripts/make-chatter.mjs makes, which go on for as long as a
 * séance does.
 */

describe("the chatter of the teeth", () => {
  const samples = listenTo("chatter")

  it("begins and ends in silence, for a loop with no click in it", () => {
    for (const each of [samples[0], ...samples.slice(-RATE / 200)])
      expect(Math.abs(each)).toBeLessThan(0.01)
  })

  it("is many short bites, and never clipped", () => {
    // By the hundredth of a second, as a bite is short
    const every = Math.round(RATE / 100)
    const loudness = Array.from(
      { length: Math.floor(samples.length / every) },
      (_, i) =>
        Math.max(
          ...samples
            .slice(i * every, (i + 1) * every)
            .map((each) => Math.abs(each)),
        ),
    )
    const most = Math.max(...loudness)
    const isOn = loudness.map((each) => each > 0.3 * most)
    const bites = isOn.filter((on, i) => on && !isOn[i - 1])
    expect(bites.length / (samples.length / RATE)).toBeGreaterThan(4)
    const peak = samples.reduce((top, each) => Math.max(top, Math.abs(each)))
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThan(0.8)
  })
})
