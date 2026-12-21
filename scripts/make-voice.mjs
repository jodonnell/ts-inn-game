/*
 * Makes the syllables of a voice, for the babble as words type out over a head:
 *
 *   node scripts/make-voice.mjs
 *
 * It writes assets/sfx/voice.wav, the same every time: a handful of short vowels,
 * one after another, each with silence after it. The game plays one at a time,
 * at each person's own pitch. Where they are must stay as `SYLLABLES` in
 * src/ui/voice.ts says, which test/ui/syllables.test.ts checks.
 */
import { RATE, smooth, write } from "./wav.mjs"

/** How many milliseconds apart they start, and how long each is. */
const EVERY = 150
const LENGTH = 90
const PEAK = 0.5

/** Each vowel's three formants, in hertz: a, e, i, o, u, and the "u" of "but". */
const VOWELS = [
  [800, 1200, 2500],
  [500, 1900, 2500],
  [300, 2300, 3000],
  [500, 900, 2400],
  [350, 800, 2300],
  [650, 1300, 2500],
]
/** How wide each formant is, in hertz, and how much it lets through. */
const WIDTHS = [90, 110, 160]
const SIZES = [1, 0.6, 0.25]

/** The voice it is pitched from, in hertz, falling a little over a syllable. */
const PITCH = 220
const FALL = 0.12
/** Where the harmonics stop, as small speakers play nothing much higher. */
const HIGHEST = 4500
/** As lips open, the formants rise to the vowel over this many seconds. */
const OPENING = 0.02
const RISE = 0.008
const DECAY = 0.03

/** How much of a harmonic at this many hertz a vowel lets through. */
const through = (formants, hertz) =>
  formants.reduce(
    (sum, formant, i) =>
      sum + SIZES[i] / (1 + ((hertz - formant) / WIDTHS[i]) ** 2),
    0,
  )

const syllable = (formants) => {
  const seconds = LENGTH / 1000
  let phase = 0
  return Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const time = i / RATE
    const pitch = PITCH * (1 - (FALL * time) / seconds)
    phase += (2 * Math.PI * pitch) / RATE
    const open = 0.7 + 0.3 * smooth(time / OPENING)
    let sum = 0
    for (let k = 1; k * pitch < HIGHEST; k += 1) {
      const shaped = formants.map((each) => each * open)
      sum += (through(shaped, k * pitch) / k) * Math.sin(k * phase)
    }
    const loud =
      smooth(time / RISE) *
      Math.exp(-time / (seconds * 2)) *
      smooth((seconds - time) / DECAY)
    return sum * loud
  })
}

const gap = Math.round(((EVERY - LENGTH) / 1000) * RATE)
const parts = VOWELS.map(syllable)
// Each as loud as the others.
const peaks = parts.map((part) =>
  part.reduce((top, each) => Math.max(top, Math.abs(each)), 0),
)
const samples = parts.flatMap((part, i) => [
  ...part.map((each) => (PEAK * each) / peaks[i]),
  ...new Array(gap).fill(0),
])
write("voice", samples)
