/*
 * Makes the sound of something picked up from the floor, out of noise:
 *
 *   node scripts/make-rustle.mjs
 *
 * It writes assets/sfx/rustle.wav, the same every time. Change the numbers here,
 * run it again, and test/ui/rustle.test.ts checks that it is still soft.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const SECONDS = 0.3
const PEAK = 0.5

/** Two strokes of cloth: when each starts, comes, goes, and how loud it is. */
const STROKES = [
  [0.005, 0.02, 0.03, 0.6],
  [0.07, 0.035, 0.05, 1],
]
/** It gets brighter as the thing comes up, between these, in hertz. */
const LOW = 700
const HIGH = 2300
/** What is lower than this sounds like wind. */
const RUMBLE = 250

const noise = createNoise(13)
const [one, two, under] = Array.from({ length: 3 }, createLowPass)

const at = (time) => {
  const hertz = LOW + (HIGH - LOW) * smooth(time / 0.16)
  const cloth = two(one(noise(), hertz), hertz)
  const loud = STROKES.reduce(
    (sum, [start, rise, fall, size]) =>
      sum + size * swell(time, start, rise, fall),
    0,
  )
  const end = smooth((SECONDS - 0.015 - time) / 0.08)
  return (cloth - under(cloth, RUMBLE)) * loud * end
}

const samples = Array.from({ length: Math.round(SECONDS * RATE) }, (_, i) =>
  at(i / RATE),
)
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "rustle",
  samples.map((each) => (PEAK * each) / most),
)
