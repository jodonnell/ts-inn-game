import { expect, it } from "vitest"
import { listenTo, RATE } from "../../../../shared/ui/listening"

/* What a sigh sounds like, as scripts/make-sigh.mjs makes it. */

const sigh = listenTo("sigh")
/** From when on the breath is let go, in seconds. */
const LETS_GO = 1.1
const loudIn = (from: number, to: number) => {
  const part = sigh.slice(from * RATE, to * RATE)
  return Math.sqrt(
    part.reduce((sum, each) => sum + each * each, 0) / part.length,
  )
}

it("breathes in softly, and out loud from when it is let go", () => {
  expect(loudIn(0.3, LETS_GO - 0.2)).toBeGreaterThan(0.005)
  expect(loudIn(LETS_GO + 0.1, LETS_GO + 0.8)).toBeGreaterThan(
    2 * loudIn(0.3, LETS_GO - 0.2),
  )
})

it("dies away, is never clipped, and is silent at both ends", () => {
  expect(loudIn(LETS_GO + 1.3, LETS_GO + 1.6)).toBeLessThan(
    0.5 * loudIn(LETS_GO + 0.1, LETS_GO + 0.8),
  )
  for (const each of [sigh[0], ...sigh.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.01)
  expect(Math.max(...sigh.map(Math.abs))).toBeLessThan(0.95)
})
