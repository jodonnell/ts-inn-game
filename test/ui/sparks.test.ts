import { expect, it } from "vitest"
import {
  beepOf,
  listenTo,
  loudnessOf,
  RATE,
  sharpnessOf,
} from "../shared/ui/listening"

/*
 * The sparks, clicks and buzz of an old fuse box that scripts/make-sparks.mjs makes,
 * which play over and over: what can be told about them without listening.
 */

const samples = listenTo("sparks")
const loudness = loudnessOf(samples)

it("lasts for a few seconds, and is never clipped", () => {
  expect(samples.length / RATE).toBeGreaterThan(2)
  expect(samples.length / RATE).toBeLessThan(6)
  const peak = samples.reduce((most, each) => Math.max(most, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})

it("starts over without a click", () => {
  for (const each of [samples[0], samples.at(-1)!])
    expect(Math.abs(each)).toBeLessThan(0.005)
})

it("is heard within the first moment, and comes and goes", () => {
  const most = Math.max(...loudness)
  expect(Math.max(...loudness.slice(0, 3))).toBeGreaterThan(0.5 * most)
  expect(Math.min(...loudness)).toBeLessThan(0.2 * most)
})

it("snaps, and is no beep", () => {
  // The buzz alone is never as sharp.
  expect(sharpnessOf(samples)).toBeGreaterThan(0.5 * Math.max(...loudness))
  expect(beepOf(samples.slice(0, RATE))).toBeLessThan(0.7)
})
