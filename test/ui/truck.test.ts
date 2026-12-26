import { expect, it } from "vitest"
import { TRUCK_EMPTIES_AFTER } from "@/src/session/sounds/truck"
import { listenTo, loudnessOf, RATE } from "../shared/ui/listening"

/*
 * The garbage truck that scripts/make-truck.mjs makes: what can be told about it without
 * listening.
 */

const samples = listenTo("truck")
/** Ten for each second */
const loudness = loudnessOf(samples)
const most = Math.max(...loudness)

it("is loud but never clipped", () => {
  const peak = samples.reduce((most, each) => Math.max(most, Math.abs(each)))
  expect(peak).toBeGreaterThan(0.5)
  expect(peak).toBeLessThan(0.95)
})

it("comes from far off, and is gone at the end", () => {
  expect(Math.max(...loudness.slice(0, 5))).toBeLessThan(0.3 * most)
  expect(Math.max(...loudness.slice(-5))).toBeLessThan(0.15 * most)
  expect(Math.abs(samples[0])).toBeLessThan(0.005)
})

it("is loudest as the bin is knocked empty, in the step in which it is", () => {
  const at = loudness.indexOf(most) / 10
  expect(Math.abs(at - TRUCK_EMPTIES_AFTER)).toBeLessThan(0.3)
  expect(samples.length / RATE).toBeGreaterThan(TRUCK_EMPTIES_AFTER + 2)
})
