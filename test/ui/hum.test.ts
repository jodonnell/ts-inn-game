import { expect, it } from "vitest"
import { TUNE, TUNE_MS } from "@/src/ui/voice"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The tune that happy guests hum, that scripts/make-hum.mjs makes, a note at a
 * time in one file.
 */

const samples = listenTo("hum")
const between = (from: number, to: number) =>
  samples.slice(
    Math.round((from * RATE) / 1000),
    Math.round((to * RATE) / 1000),
  )
const loudest = (part: readonly number[]) =>
  part.reduce((top, each) => Math.max(top, Math.abs(each)), 0)

it("is a few seconds of notes, each in its place and silent at both ends", () => {
  expect((1000 * samples.length) / RATE).toBeCloseTo(TUNE_MS, 0)
  expect(TUNE_MS).toBeGreaterThan(2000)
  expect(TUNE_MS).toBeLessThan(5000)
  expect(TUNE[0].at).toBe(0)
  TUNE.forEach(({ at, length }, i) => {
    const next = TUNE[i + 1]?.at ?? TUNE_MS
    expect(at + length).toBeLessThanOrEqual(next)
    const note = between(at, at + length)
    expect(loudest(note)).toBeGreaterThan(0.2)
    for (const end of [note.slice(0, 5), note.slice(-5)])
      expect(loudest(end)).toBeLessThan(0.005)
    expect(loudest(between(at + length, next))).toBeLessThan(0.005)
  })
})

it("goes up and down, and ends on a long note", () => {
  /** How often it goes up through zero in a second: the hertz of its hum. */
  const pitches = TUNE.map(({ at, length }) => {
    const part = between(at + 50, at + length - 60)
    const ups = part.flatMap((each, i) =>
      i > 0 && part[i - 1] < 0 && each >= 0 ? [i] : [],
    )
    return ((ups.length - 1) * RATE) / (ups.at(-1)! - ups[0])
  })
  const steps = pitches.slice(1).map((each, i) => each - pitches[i])
  expect(steps.some((each) => each > 10)).toBe(true)
  expect(steps.some((each) => each < -10)).toBe(true)
  expect(new Set(pitches.map(Math.round)).size).toBeGreaterThan(3)
  // As people hum
  for (const each of pitches) {
    expect(each).toBeGreaterThan(120)
    expect(each).toBeLessThan(450)
  }
  expect(TUNE.at(-1)!.length).toBeGreaterThan(TUNE[0].length)
})

it("is soft: never clipped, and duller than talk", () => {
  expect(loudest(samples)).toBeGreaterThan(0.3)
  expect(loudest(samples)).toBeLessThan(0.8)
  expect(Math.max(...loudnessOf(samples))).toBeLessThan(0.4)
  /** For how loud it is, as it is held for longer than any syllable. */
  const edgeOf = (sound: readonly number[]) =>
    sharpnessOf(sound) / Math.max(...loudnessOf(sound))
  expect(edgeOf(samples)).toBeLessThan(edgeOf(listenTo("voice")))
})
