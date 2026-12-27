import { describe, expect, it } from "vitest"
import { listenTo, RATE } from "../shared/ui/listening"

/*
 * What lands in the trash, as scripts/make-splat.mjs makes it.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

describe("the splat", () => {
  const samples = listenTo("splat")
  it("is short, never clipped, and silent at both ends", () => {
    expect(samples.length / RATE).toBeLessThan(1)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)])
      expect(Math.abs(each)).toBeLessThan(0.005)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.8)
  })
})
