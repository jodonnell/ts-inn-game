import { describe, expect, it } from "vitest"
import {
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
  sharpnessOf,
} from "../shared/ui/listening"

/*
 * A mouse as scripts/make-mouse.mjs makes it: its squeak, and its tiny running feet.
 */

const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
const squeak = listenTo("squeak")
const patter = listenTo("patter")

describe.each([
  { name: "squeak", samples: squeak },
  { name: "patter", samples: patter },
])("the $name of a mouse", ({ samples }) => {
  it("is short, never clipped, and silent at both ends", () => {
    expect(samples.length / RATE).toBeLessThan(0.5)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)])
      expect(Math.abs(each)).toBeLessThan(0.005)
    expect(peakOf(samples)).toBeGreaterThan(0.3)
    expect(peakOf(samples)).toBeLessThan(0.8)
  })
})

it("squeaks high, but not so that it hurts", () => {
  expect(heightOf(squeak)).toBeGreaterThan(1800)
  expect(heightOf(squeak)).toBeLessThan(4000)
})

it("has feet that tap, softer than a squeak is sharp", () => {
  expect(sharpnessOf(patter)).toBeLessThan(sharpnessOf(squeak))
  // Several taps, with silence between them
  const parts = Array.from({ length: 60 }, (_, i) =>
    peakOf(patter.slice((i * RATE) / 200, ((i + 1) * RATE) / 200)),
  )
  const isLoud = parts.map((part) => part > 0.15)
  const taps = isLoud.filter((now, i) => now && !isLoud[i - 1])
  expect(taps.length).toBeGreaterThanOrEqual(3)
})

it("has a door that slams harder than one that is shut", () => {
  const [slam, latch] = [listenTo("slam"), listenTo("latch")]
  expect(peakOf(slam)).toBeLessThan(0.99)
  expect(Math.max(...loudnessOf(slam))).toBeGreaterThan(
    1.2 * Math.max(...loudnessOf(latch)),
  )
})
