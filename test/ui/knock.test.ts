import { expect, it } from "vitest"
import { listenTo, RATE } from "../shared/ui/listening"

/* What a knock at a door sounds like, as scripts/make-knock.mjs makes it. */

it("is three raps, never clipped, and silent at its end", () => {
  const samples = listenTo("knock")
  const peakIn = (from: number, to: number) =>
    samples
      .slice(Math.round(from * RATE), Math.round(to * RATE))
      .reduce((top, each) => Math.max(top, Math.abs(each)), 0)
  expect(samples.length / RATE).toBeLessThan(1)
  expect(peakIn(0, 1)).toBeLessThan(0.95)
  for (const at of [0, 0.22, 0.44]) {
    expect(peakIn(at, at + 0.05)).toBeGreaterThan(0.3)
    // It is as good as over before the next.
    expect(peakIn(at + 0.17, at + 0.21)).toBeLessThan(0.1)
  }
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
})
