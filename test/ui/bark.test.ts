import { expect, it } from "vitest"
import { heightOf, listenTo, RATE } from "../shared/ui/listening"

/* What the dog sounds like, as scripts/make-bark.mjs makes it. */

const bark = listenTo("bark")
const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

it("has a bark that is short, never clipped, and silent at its end", () => {
  expect(bark.length / RATE).toBeLessThan(0.6)
  for (const each of [bark[0], ...bark.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
  expect(peakOf(bark)).toBeGreaterThan(0.5)
  expect(peakOf(bark)).toBeLessThan(0.95)
})

it("has it as deep as that of a very big dog", () => {
  const height = heightOf(bark.slice(0.06 * RATE, 0.18 * RATE))
  // The middle of all that is in it, and not only of his voice
  expect(height).toBeGreaterThan(200)
  expect(height).toBeLessThan(600)
})
