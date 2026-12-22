/*
 * Makes the tune that happy guests hum as they pass by:
 *
 *   node scripts/make-hum.mjs
 *
 * It writes assets/sfx/hum.wav, the same every time: a few notes, each silent at
 * both ends. The game plays one at a time, at each guest's own pitch, so that
 * they get louder and softer as the guest walks. Where they are must stay as
 * `TUNE` in src/ui/voice.ts says, which test/ui/hum.test.ts checks.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const BEAT = 240
/** Milliseconds of silence before the next note. */
const GAP = 20
const PEAK = 0.5

/** Each note's hertz, and how many beats after the start it comes. */
const NOTES = [
  [196, 0],
  [261.6, 1],
  [329.6, 2],
  [392, 6],
  [329.6, 7],
  [293.7, 9],
  [246.9, 10],
  [261.6, 12],
]
/** How many beats it all takes, and the most that one note does. */
const BEATS = 14
const LONGEST = 3.5

/** With closed lips, little gets through but the lowest harmonics. */
const HARMONICS = [1, 0.35, 0.12, 0.05, 0.02]
const RISE = 0.05
const FALL = 0.09
/** It wavers a little once it has been held for a while. */
const WAVER = { hertz: 5.2, size: 0.006, after: 0.25 }
/** It starts a little too low, and slides up. */
const SLIDE = { size: 0.03, seconds: 0.04 }
const BREATH = 0.02

const noise = createNoise(5)

const noteOf = ([hertz, at], i) => {
  const beats = Math.min(LONGEST, (NOTES[i + 1]?.[1] ?? BEATS) - at)
  const seconds = (beats * BEAT - GAP) / 1000
  const soften = createLowPass()
  let phase = 0
  return Array.from({ length: Math.round(seconds * RATE) }, (_, j) => {
    const time = j / RATE
    const waver =
      WAVER.size *
      smooth((time - WAVER.after) / 0.3) *
      Math.sin(2 * Math.PI * WAVER.hertz * time)
    const slide = SLIDE.size * Math.exp(-time / SLIDE.seconds)
    phase += (2 * Math.PI * hertz * (1 + waver - slide)) / RATE
    const sum = HARMONICS.reduce(
      (total, size, k) => total + size * Math.sin((k + 1) * phase),
      BREATH * soften(noise(), 900),
    )
    const loud =
      smooth(time / RISE) *
      Math.exp(-time / 1.2) *
      smooth((seconds - time) / FALL)
    return sum * loud
  })
}

const samples = new Array(Math.round((BEATS * BEAT * RATE) / 1000)).fill(0)
NOTES.forEach((note, i) => {
  const start = Math.round((note[1] * BEAT * RATE) / 1000)
  noteOf(note, i).forEach((each, j) => {
    samples[start + j] = each
  })
})
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "hum",
  samples.map((each) => (PEAK * each) / most),
)
