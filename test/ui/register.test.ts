import { expect, it } from "vitest"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
} from "../shared/ui/listening"

/*
 * The cash register that scripts/make-register.mjs makes: what can be told about it
 * without listening.
 */

const samples = listenTo("register")
const loudness = loudnessOf(samples)

it("is a clack and a bright bell that rings on", () => {
  expect(samples.length / RATE).toBeLessThan(1.5)
  const [clack, bell] = [
    samples.slice(0, RATE * 0.08),
    samples.slice(RATE * 0.15),
  ]
  expect(heightOf(bell)).toBeGreaterThan(1.3 * heightOf(clack))
  // More than one pitch, or it would beep
  expect(beepOf(bell)).toBeLessThan(0.9)
  const most = Math.max(...loudness)
  expect(loudness.indexOf(most)).toBeLessThan(3)
  expect(loudness[4]).toBeGreaterThan(most / 10)
})

it("starts and ends without a click, and is never clipped", () => {
  for (const each of [samples[0], ...samples.slice(-RATE / 100)])
    expect(Math.abs(each)).toBeLessThan(0.005)
  const peak = samples.reduce((max, each) => Math.max(max, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.3)
  expect(peak).toBeLessThan(0.95)
})
