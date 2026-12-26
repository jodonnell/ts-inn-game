import { expect, it } from "vitest"
import { listenTo, loudnessOf, RATE } from "../shared/ui/listening"

/*
 * The alarm clocks that scripts/make-alarm.mjs makes, which play over and over: what can
 * be told about them without listening.
 */

const samples = listenTo("alarm")

it("rattles on, with a short breath in between", () => {
  const loudness = loudnessOf(samples)
  const most = Math.max(...loudness)
  const loud = loudness.filter((each) => each > most / 3)
  expect(loud.length).toBeGreaterThan(loudness.length * 0.6)
  expect(loud.length).toBeLessThan(loudness.length)
})

it("starts over without a click, and is never clipped", () => {
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.005)
  const peak = samples.reduce((max, each) => Math.max(max, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})
