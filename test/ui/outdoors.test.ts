import { describe, expect, it } from "vitest"
import { CALLS } from "@/src/session/outdoors"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
  sharpnessOf,
} from "../shared/ui/listening"

/*
 * What is heard outside on a dry day and night, that scripts/make-air.mjs,
 * make-crickets.mjs and make-birds.mjs make: what can be told about it without
 * listening.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((most, each) => Math.max(most, Math.abs(each)), 0)
const jumpsIn = (samples: readonly number[]) =>
  samples.map((each, i) => Math.abs(each - samples.at(i - 1)!))

describe.each(["air", "crickets", "bees"])("the %s", (name) => {
  const samples = listenTo(name)

  it("lasts a few seconds, and is never clipped", () => {
    expect(samples.length / RATE).toBeGreaterThan(4)
    expect(samples.length / RATE).toBeLessThan(10)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.95)
  })

  it("goes on from its end to its start without a click", () => {
    const [seam, ...jumps] = jumpsIn(samples)
    expect(seam).toBeLessThan(0.75 * peakOf(jumps))
  })

  it("is about as loud all through, with nothing to notice as it comes round", () => {
    const seconds = Array.from(
      { length: Math.floor(samples.length / RATE) },
      (_, i) => {
        const part = samples.slice(i * RATE, (i + 1) * RATE)
        return Math.sqrt(part.reduce((sum, each) => sum + each ** 2, 0) / RATE)
      },
    )
    expect(Math.max(...seconds)).toBeLessThan(1.6 * Math.min(...seconds))
  })
})

it("has air that is softer than rain: a breath, and no hiss", () => {
  const softness = (name: string) => {
    const samples = listenTo(name)
    return sharpnessOf(samples) / Math.max(...loudnessOf(samples))
  }
  expect(softness("air")).toBeLessThan(softness("rain") / 2)
})

describe("each bird's call", () => {
  const samples = listenTo("birds")
  const calls = CALLS.map(({ at, length }) =>
    samples.slice((at * RATE) / 1000, ((at + length) * RATE) / 1000),
  )

  it("is silent at both ends, never clipped, and all of the file is one", () => {
    expect(peakOf(samples)).toBeLessThan(0.95)
    for (const call of calls) {
      expect(peakOf(call)).toBeGreaterThan(0.2)
      expect(Math.abs(call[0])).toBeLessThan(0.005)
      expect(peakOf(call.slice(-RATE / 50))).toBeLessThan(0.005)
    }
    const { at, length } = CALLS.at(-1)!
    expect(samples.length / RATE).toBeCloseTo((at + length) / 1000, 0)
  })

  it("is a clear high whistle, that moves", () => {
    for (const call of calls) {
      const sung = call.slice(0, RATE / 2)
      expect(heightOf(sung)).toBeGreaterThan(1800)
      expect(heightOf(sung)).toBeLessThan(5000)
      expect(beepOf(sung)).toBeLessThan(0.98)
    }
  })
})
