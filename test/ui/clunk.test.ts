import { expect, it } from "vitest"
import { listenTo, RATE } from "../shared/ui/listening"

/* What the washer that walks sounds like, as scripts/make-clunk.mjs makes it. */

it("is short enough to come over and over, never clipped, and silent at its end", () => {
  const samples = listenTo("clunk")
  const peak = samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
  expect(samples.length / RATE).toBeLessThan(0.4)
  expect(peak).toBeGreaterThan(0.5)
  expect(peak).toBeLessThan(0.95)
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
})
