import { expect, it } from "vitest"
import { BLACKOUT } from "@/src/sim/blackout"
import { listenTo, loudnessOf, RATE } from "../shared/ui/listening"

/*
 * What scripts/make-power.mjs makes of the power going out: what can be told about it
 * without listening.
 */

const [out, last] = ["power-out", "last-lamp"].map(listenTo)
const loudnessIn = (from: number, to: number) => {
  const samples = out.slice(from * RATE, to * RATE)
  return Math.sqrt(
    samples.reduce((sum, each) => sum + each ** 2, 0) / samples.length,
  )
}

it("has a clunk for every lamp but the last, each louder than the one before", () => {
  const clunks = BLACKOUT.clunks
    .slice(0, -1)
    .map((at) => loudnessIn(at, at + 0.06))
  expect(clunks).toEqual(clunks.toSorted((one, other) => one - other))
  const [first] = BLACKOUT.clunks
  expect(clunks[0]).toBeGreaterThan(1.5 * loudnessIn(first - 0.08, first))
  // Into the dark, and no further
  expect(out.length / RATE).toBeLessThan(BLACKOUT.over)
})

it("has the last clunk come at once, and leave silence", () => {
  const loudness = loudnessOf(last)
  expect(loudness[0]).toBe(Math.max(...loudness))
  const silent = Math.round(
    10 * (BLACKOUT.over - BLACKOUT.clunks.at(-1)! - 0.3),
  )
  for (const each of loudness.slice(silent))
    expect(each).toBeLessThan(0.05 * loudness[0])
  expect(Math.max(...[...out, ...last].map(Math.abs))).toBeLessThan(0.95)
})
