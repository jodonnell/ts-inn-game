import { describe, expect, it } from "vitest"
import { SYLLABLES } from "@/src/ui/voice"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The syllables of a voice, that scripts/make-voice.mjs makes, one after another
 * in one file.
 */

describe("the syllables of a voice", () => {
  const samples = listenTo("voice")
  const { count, every, length } = SYLLABLES
  /** The samples of one, from where it starts to where the next does. */
  const syllable = (i: number) =>
    samples.slice(
      Math.round((i * every * RATE) / 1000),
      Math.round(((i + 1) * every * RATE) / 1000),
    )
  const loudest = (part: readonly number[]) =>
    part.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

  it("are a handful, each in its place, with silence after it", () => {
    expect(count).toBeGreaterThanOrEqual(4)
    expect(count).toBeLessThanOrEqual(8)
    expect(length).toBeLessThan(every)
    expect(samples.length / RATE).toBeCloseTo((count * every) / 1000, 2)
    for (let i = 0; i < count; i += 1) {
      const part = syllable(i)
      const end = Math.round((length * RATE) / 1000)
      expect(Math.abs(part[0])).toBeLessThan(0.005)
      expect(loudest(part.slice(0, end))).toBeGreaterThan(0.2)
      expect(loudest(part.slice(end))).toBeLessThan(0.005)
    }
  })

  it("are short, as a blip is", () => {
    expect(length).toBeGreaterThanOrEqual(50)
    expect(length).toBeLessThanOrEqual(120)
  })

  it("all differ", () => {
    const parts = Array.from({ length: count }, (_, i) => syllable(i))
    for (const [i, part] of parts.entries()) {
      for (const other of parts.slice(i + 1)) {
        const apart = part.reduce(
          (sum, each, at) => sum + Math.abs(each - (other[at] ?? 0)),
          0,
        )
        expect(apart / part.length).toBeGreaterThan(0.01)
      }
    }
  })

  it("are soft: never clipped, and far duller than thunder", () => {
    const peak = loudest(samples)
    expect(peak).toBeGreaterThan(0.3)
    expect(peak).toBeLessThan(0.8)
    expect(Math.max(...loudnessOf(samples))).toBeLessThan(
      Math.max(...loudnessOf(listenTo("thunderclap"))),
    )
    expect(sharpnessOf(samples)).toBeLessThan(
      0.5 * sharpnessOf(listenTo("thunderclap")),
    )
  })
})
