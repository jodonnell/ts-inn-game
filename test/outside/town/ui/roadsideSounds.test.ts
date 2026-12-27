import { describe, expect, it } from "vitest"
import { listenTo, loudnessOf, sharpnessOf } from "../../../shared/ui/listening"

/* What scripts/make-roadside.mjs makes. */

const peakOf = (samples: ArrayLike<number>) =>
  Array.from(samples).reduce((most, each) => Math.max(most, Math.abs(each)), 0)

describe.each(["neon", "tubes", "jukebox", "pump"])("the sound %s", (name) => {
  const samples = listenTo(name)

  it("goes round without a click, and is never clipped", () => {
    const steps = Array.from(samples, (each, i) =>
      Math.abs(each - (samples[i - 1] ?? each)),
    )
    const most = steps.reduce((max, each) => Math.max(max, each), 0)
    expect(Math.abs(samples[0] - samples.at(-1)!)).toBeLessThan(most * 1.05)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.8)
  })

  it("is heard all the time", () => {
    const loudness = loudnessOf(samples)
    const quiet = loudness.filter((each) => each < 0.02 * Math.max(...loudness))
    expect(quiet.length).toBeLessThan(0.1 * loudness.length)
  })
})

it("has the pump far louder than the lights over it, and the neon sharper", () => {
  const mean = (name: string) => {
    const all = loudnessOf(listenTo(name))
    return all.reduce((sum, each) => sum + each, 0) / all.length
  }
  expect(mean("pump")).toBeGreaterThan(1.3 * mean("tubes"))
  expect(sharpnessOf(listenTo("neon"))).toBeGreaterThan(
    sharpnessOf(listenTo("tubes")),
  )
})
