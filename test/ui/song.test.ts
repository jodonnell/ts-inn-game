import { expect, it } from "vitest"
import { MELODY, PHRASE_MS } from "@/src/ui/voice"
import { listenTo, loudnessOf, RATE, sharpnessOf } from "../shared/ui/listening"

/*
 * The tune of whoever comes home drunk, that scripts/make-song.mjs makes: four
 * phrases in one file, a note at a time.
 */

const samples = listenTo("song")
const notes = MELODY.flatMap((phrase, i) =>
  phrase.map(({ at, length }) => ({ at: i * PHRASE_MS + at, length })),
)
const between = (from: number, to: number) =>
  samples.slice(
    Math.round((from * RATE) / 1000),
    Math.round((to * RATE) / 1000),
  )
const loudest = (part: readonly number[]) =>
  part.reduce((top, each) => Math.max(top, Math.abs(each)), 0)
/** How high a note is, by where the sound is most like itself a moment later. */
const pitchOf = (part: readonly number[]) => {
  const alike = (by: number) =>
    part
      .slice(0, 1500)
      .reduce((sum, each, i) => sum + each * (part[i + by] ?? 0), 0)
  const lags = Array.from({ length: 160 }, (_, i) => 50 + i)
  const best = lags.reduce((one, other) =>
    alike(other) > alike(one) ? other : one,
  )
  return RATE / best
}

it("is four phrases of notes, each in its place and silent at both ends", () => {
  expect(MELODY).toHaveLength(4)
  expect((1000 * samples.length) / RATE).toBeCloseTo(4 * PHRASE_MS, 0)
  notes.forEach(({ at, length }, i) => {
    const next = notes[i + 1]?.at ?? 4 * PHRASE_MS
    expect(at + length).toBeLessThanOrEqual(next)
    const note = between(at, at + length)
    expect(loudest(note)).toBeGreaterThan(0.2)
    for (const end of [note.slice(0, 5), note.slice(-5)])
      expect(loudest(end)).toBeLessThan(0.01)
    expect(loudest(between(at + length, next))).toBeLessThan(0.005)
  })
})

it("goes up and down as people sing, and is a little off", () => {
  const pitches = notes.map(({ at, length }) =>
    pitchOf(between(at + 80, at + length)),
  )
  for (const each of pitches) {
    expect(each).toBeGreaterThan(120)
    expect(each).toBeLessThan(420)
  }
  expect(Math.max(...pitches) / Math.min(...pitches)).toBeGreaterThan(1.4)
  /** How far each is from the nearest key of a piano, in shares of a semitone. */
  const off = pitches.map((each) => {
    const keys = 12 * Math.log2(each / 440)
    return Math.abs(keys - Math.round(keys))
  })
  expect(off.filter((each) => each > 0.12).length).toBeGreaterThan(
    notes.length / 4,
  )
})

it("is never clipped, nor sharper than talk", () => {
  expect(loudest(samples)).toBeGreaterThan(0.3)
  expect(loudest(samples)).toBeLessThan(0.8)
  const edgeOf = (sound: readonly number[]) =>
    sharpnessOf(sound) / Math.max(...loudnessOf(sound))
  expect(edgeOf(samples)).toBeLessThan(edgeOf(listenTo("voice")))
})
