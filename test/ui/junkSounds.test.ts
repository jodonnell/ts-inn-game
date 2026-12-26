import { describe, expect, it } from "vitest"
import {
  beepOf,
  heightOf,
  listenTo,
  loudnessOf,
  RATE,
} from "../shared/ui/listening"

/*
 * Junk that is broken up, as scripts/make-junk.mjs makes it: what can be told about it
 * without listening.
 */

const blowEvery = 0.7
const peakOf = (samples: readonly number[]) =>
  samples.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

describe.each(["chop", "clang", "crash"])("a %s", (name) => {
  const samples = [...listenTo(name)]

  it("comes at once, dies away, and is never clipped", () => {
    const loudness = loudnessOf(samples)
    const most = Math.max(...loudness)
    expect(loudness.indexOf(most) / loudness.length).toBeLessThan(0.35)
    expect(loudness.at(-1)!).toBeLessThan(most / 5)
    expect(peakOf(samples)).toBeGreaterThan(0.5)
    expect(peakOf(samples)).toBeLessThan(0.95)
    for (const each of [samples[0], ...samples.slice(-RATE / 100)])
      expect(Math.abs(each)).toBeLessThan(0.01)
  })
})

it("is over before the next blow, unless it all falls apart", () => {
  expect(listenTo("chop").length / RATE).toBeLessThan(blowEvery)
  expect(listenTo("clang").length / RATE).toBeLessThan(1.3 * blowEvery)
  expect(listenTo("crash").length / RATE).toBeGreaterThan(blowEvery)
})

it("rings if it is of iron, and higher than wood does", () => {
  const [wood, iron] = ["chop", "clang"].map((name) => listenTo(name))
  expect(heightOf(iron)).toBeGreaterThan(1.3 * heightOf(wood))
  expect(beepOf(iron)).toBeGreaterThan(beepOf(wood))
})
