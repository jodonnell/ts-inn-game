import { describe, expect, it } from "vitest"
import { heightOf, listenTo, RATE } from "../shared/ui/listening"

/*
 * The hen as scripts/make-hen.mjs makes her, and an egg of hers that breaks.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

describe.each(["cluck", "cackle", "splat"])("the %s of the hen", (name) => {
  const samples = listenTo(name)
  it("is short, never clipped, and silent at both ends", () => {
    expect(samples.length / RATE).toBeLessThan(1)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)])
      expect(Math.abs(each)).toBeLessThan(0.005)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.8)
  })
})

it("tells of an egg higher than she clucks", () => {
  expect(heightOf(listenTo("cackle"))).toBeGreaterThan(
    heightOf(listenTo("cluck")),
  )
})
