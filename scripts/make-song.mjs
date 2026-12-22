/*
 * Makes the tune that whoever comes home from a party sings, on "la":
 *
 *   node scripts/make-song.mjs
 *
 * It writes assets/sfx/song.wav, the same every time: four phrases of a waltz of
 * our own, each of notes that are silent at both ends. The game plays one note at a
 * time, at each guest's own pitch, so that they get louder and softer as the
 * singer walks, and stop as soon as they do. Where they are must stay as `MELODY` in
 * src/ui/voice.ts says, which test/ui/song.test.ts checks.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const BEAT = 290
/** Milliseconds of silence before the next note. */
const GAP = 30
const PEAK = 0.5

/**
 * Each phrase by its notes, in half tones from the G below middle C: two to begin
 * with, three bars of three, and one to hold.
 */
const PHRASES = [
  [0, 2, 4, -5, -3, 0, -1, -3, 2, 0, -1, -5],
  [0, 2, 4, -5, -3, 0, 4, 2, -1, 0, 2, 0],
  [4, 5, 7, 4, 5, 2, 4, 5, 4, 0, 2, -3],
  [-3, -1, 0, -3, -5, 2, 0, -1, 2, -1, -5, 0],
]
const G = 196
/** How many beats each phrase takes, and its last note. */
const BEATS = 13
const HELD = 2

/** How far off a note can be, in half tones, and that it sags as it is held. */
const OFF = 0.45
const SAG = 0.35
/** It wavers more the longer it is held, */
const WAVER = { hertz: 5.4, size: 0.014, after: 0.18 }
/** and slides up to where it should be. */
const SLIDE = { size: 0.07, seconds: 0.05 }
const RISE = 0.03
const FALL = 0.07
const BREATH = 0.03

/** "La", by its formants in hertz, how wide each is, and how much it lets through. */
const FORMANTS = [
  [700, 120, 1],
  [1150, 140, 0.25],
  [2500, 200, 0.06],
]
/** Where the harmonics stop: it comes from down the hallway, not from beside one. */
const HIGHEST = 2800
/** The tongue comes off the "l" in this many seconds. */
const OPENING = 0.05

const through = (hertz, open) =>
  0.25 / (1 + (hertz / 400) ** 2) +
  FORMANTS.reduce(
    (sum, [formant, width, size]) =>
      sum + size / (1 + ((hertz - formant * open) / width) ** 2),
    0,
  )

const chance = createNoise(11)
const noise = createNoise(12)

const noteOf = (halfTones, beats) => {
  const seconds = (beats * BEAT - GAP) / 1000
  const hertz = G * 2 ** ((halfTones + OFF * chance()) / 12)
  const soften = createLowPass()
  let phase = 0
  const samples = Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const time = i / RATE
    const waver =
      WAVER.size *
      smooth((time - WAVER.after) / 0.3) *
      Math.sin(2 * Math.PI * WAVER.hertz * time)
    const slide = SLIDE.size * Math.exp(-time / SLIDE.seconds)
    const sag = 2 ** ((-SAG * smooth((time - 0.3) / 0.4)) / 12)
    const pitch = hertz * sag * (1 + waver - slide)
    phase += (2 * Math.PI * pitch) / RATE
    const open = 0.55 + 0.45 * smooth(time / OPENING)
    let sum = BREATH * soften(noise(), 1200)
    for (let k = 1; k * hertz < HIGHEST; k += 1)
      sum += (through(k * pitch, open) / k ** 0.9) * Math.sin(k * phase)
    const loud =
      smooth(time / RISE) *
      Math.exp(-time / 1.5) *
      smooth((seconds - time) / FALL)
    return sum * loud
  })
  // Each as loud as the others.
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each) => (PEAK * each) / most)
}

const samples = new Array(
  Math.round((PHRASES.length * BEATS * BEAT * RATE) / 1000),
).fill(0)
PHRASES.forEach((notes, phrase) =>
  notes.forEach((halfTones, i) => {
    const beats = i === notes.length - 1 ? HELD : 1
    const start = Math.round(((phrase * BEATS + i) * BEAT * RATE) / 1000)
    noteOf(halfTones, beats).forEach((each, j) => {
      samples[start + j] = each
    })
  }),
)
write("song", samples)
