import { expect, it } from "vitest"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
} from "../shared/ui/listening"

/*
 * Number plates that fall on floorboards, as scripts/make-clatter.mjs makes them: what can
 * be told about it without listening.
 */

const samples = listenTo("clatter")

it("is several bright knocks, which die away", () => {
  expect(samples.length / RATE).toBeLessThan(2)
  expect(heightOf(samples)).toBeGreaterThan(1000)
  expect(beepOf(samples)).toBeLessThan(0.8)
  const loudness = loudnessOf(samples)
  const most = Math.max(...loudness)
  expect(loudness.indexOf(most)).toBeLessThan(8)
  expect(loudness.at(-1)!).toBeLessThan(most / 5)
})

it("starts and ends without a click, and is never clipped", () => {
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.005)
  const peak = samples.reduce((max, each) => Math.max(max, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})
