import { expect, it } from "vitest"
import { RING } from "@/src/render/deskPhone"
import { listenTo, loudnessOf, RATE } from "../shared/ui/listening"

/*
 * The ring of the phone at the desk that scripts/make-ring.mjs makes, which plays
 * over and over: what can be told about it without listening.
 */

const samples = listenTo("ring")
const loudness = loudnessOf(samples)
const most = Math.max(...loudness)

it("is as long as the phone is seen to shake, and rings when it does", () => {
  expect(samples.length / RATE).toBeCloseTo(RING.every, 3)
  loudness.forEach((loud, tenth) => {
    const middle = tenth / 10 + 0.05
    const isRinging = RING.bursts.some(
      ([from, to]) => middle > from && middle < to,
    )
    if (isRinging) expect(loud, `${middle}`).toBeGreaterThan(most / 3)
    // The bells ring on for a moment.
    else if (!RING.bursts.some(([, to]) => middle > to && middle < to + 0.1))
      expect(loud, `${middle}`).toBeLessThan(most / 3)
  })
  // Silent before it starts over
  expect(Math.max(...loudness.slice(-5))).toBeLessThan(most / 50)
})

it("starts over without a click, and is never clipped", () => {
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.005)
  const peak = samples.reduce((max, each) => Math.max(max, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})
