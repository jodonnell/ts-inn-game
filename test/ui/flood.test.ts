import { expect, it } from "vitest"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
  sharpnessOf,
} from "../shared/ui/listening"

/*
 * The water of a toilet that has run over, and the last of it as it drains, as
 * scripts/make-flood.mjs makes them: what can be told about them without listening.
 */

const [flood, drain] = ["flood", "drain"].map(listenTo)
const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

it("is never clipped", () => {
  for (const samples of [flood, drain]) {
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.95)
  }
})

it("runs on without a seam, and never stops", () => {
  const jumps = flood.slice(1).map((each, i) => Math.abs(each - flood[i]))
  const most = jumps.reduce((top, each) => Math.max(top, each), 0)
  expect(Math.abs(flood[0] - flood.at(-1)!)).toBeLessThanOrEqual(most)
  const loudness = loudnessOf(flood)
  expect(Math.min(...loudness)).toBeGreaterThan(0.15 * Math.max(...loudness))
})

it("is water that gurgles: neither a hiss nor a beep", () => {
  for (const samples of [flood, drain]) {
    expect(sharpnessOf(samples)).toBeLessThan(
      0.6 * Math.max(...loudnessOf(samples)),
    )
    expect(beepOf(samples.slice(0, 2 * RATE))).toBeLessThan(0.5)
  }
})

it("drains in a few seconds, higher as less is left, and ends in silence", () => {
  expect(drain.length / RATE).toBeGreaterThan(1.5)
  expect(drain.length / RATE).toBeLessThan(4)
  const part = (from: number) => drain.slice(from * RATE, (from + 0.4) * RATE)
  expect(heightOf(part(1.4))).toBeGreaterThan(1.3 * heightOf(part(0)))
  for (const each of [drain[0], ...drain.slice(-RATE / 50)])
    expect(Math.abs(each)).toBeLessThan(0.01)
})
