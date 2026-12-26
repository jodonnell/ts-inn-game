import { expect, it } from "vitest"
import { SIGH } from "@/src/sim/morningAfter"
import { listenTo, RATE } from "../shared/ui/listening"

/* What a sigh sounds like, as scripts/make-sigh.mjs makes it. */

const sigh = listenTo("sigh")
const loudIn = (from: number, to: number) => {
  const part = sigh.slice(from * RATE, to * RATE)
  return Math.sqrt(
    part.reduce((sum, each) => sum + each * each, 0) / part.length,
  )
}

it("breathes in softly, and out loud from when they are seen to", () => {
  const { lets } = SIGH
  expect(loudIn(0.3, lets - 0.2)).toBeGreaterThan(0.005)
  expect(loudIn(lets + 0.1, lets + 0.8)).toBeGreaterThan(
    2 * loudIn(0.3, lets - 0.2),
  )
})

it("dies away, is never clipped, and is silent at both ends", () => {
  const { lets } = SIGH
  expect(loudIn(lets + 1.3, lets + 1.6)).toBeLessThan(
    0.5 * loudIn(lets + 0.1, lets + 0.8),
  )
  for (const each of [sigh[0], ...sigh.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
  expect(Math.max(...sigh.map(Math.abs))).toBeLessThan(0.95)
})
