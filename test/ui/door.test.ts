import { describe, expect, it } from "vitest"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "./listening"

/*
 * A door that creaks open and latches shut, as scripts/make-door.mjs makes it.
 */

describe.each(["creak", "latch"])("the %s of a door", (name) => {
  const samples = listenTo(name)

  it("is soft, never clipped, and silent at both ends", () => {
    for (const each of [samples[0], ...samples.slice(-RATE / 100)]) {
      expect(Math.abs(each)).toBeLessThan(0.005)
    }
    const peak = samples.reduce((top, each) => Math.max(top, Math.abs(each)))
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThan(0.8)
  })
})

describe("a door", () => {
  const [creak, latch] = ["creak", "latch"].map(listenTo)

  it("creaks for about as long as it swings open", () => {
    expect(creak.length / RATE).toBeGreaterThan(0.4)
    expect(creak.length / RATE).toBeLessThan(0.8)
    // Its loudness goes on, and doesn't die away at once
    const loudness = loudnessOf(creak)
    const most = Math.max(...loudness)
    expect(loudness.filter((each) => each > 0.3 * most).length).toBeGreaterThan(
      2,
    )
  })

  it("latches shut with a click as it ends its swing, half a second on", () => {
    expect(latch.length / RATE).toBeLessThan(0.9)
    const loudness = loudnessOf(latch)
    const loudestAt = loudness.indexOf(Math.max(...loudness)) / 10
    expect(loudestAt).toBeGreaterThanOrEqual(0.3)
    expect(loudestAt).toBeLessThanOrEqual(0.6)
    // A click, sharper than the creak but duller than thunder
    expect(sharpnessOf(latch)).toBeGreaterThan(sharpnessOf(creak))
    expect(sharpnessOf(latch)).toBeLessThan(
      sharpnessOf(listenTo("thunderclap")),
    )
  })
})
