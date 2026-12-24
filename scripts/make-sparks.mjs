/*
 * Makes the sound of somebody at work on an old fuse box: it buzzes in fits, spits
 * small sparks, and now and then a switch clicks:
 *
 *   node scripts/make-sparks.mjs
 *
 * It writes assets/sfx/sparks.wav, the same every time, which plays over and over: it
 * is silent where it starts and ends. Change the numbers here, run it again, and
 * test/ui/sparks.test.ts checks what can be told without listening.
 */
import { ended, loudest, pressed, put, struck } from "./things.mjs"
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const SECONDS = 4
const PEAK = 0.7

/** The mains, in hertz, and how loud each of what rings along with it is. */
const MAINS = 60
const OVERTONES = [0, 0.5, 0.15, 1, 0.1, 0.8, 0.1, 0.55, 0.05, 0.4, 0, 0.3]
/** When it buzzes, from when to when in seconds, and how loud. */
const FITS = [
  [0.1, 0.75, 1],
  [1.05, 1.35, 0.6],
  [1.5, 2.3, 0.85],
  [2.75, 3.75, 1],
]
/** Each crackles for a moment: when, and how loud. */
const SPARKS = [
  [0.09, 1],
  [0.62, 0.5],
  [1.04, 0.8],
  [1.47, 0.65],
  [2.22, 1],
  [2.74, 0.7],
  [3.3, 0.9],
  [3.62, 0.5],
]
const SNAPS = { count: 9, within: 0.13, dies: 0.0025 }
/** A switch goes one way, and then the other. */
const CLICKS = [
  [0.01, 1],
  [1.42, 0.8],
  [2.6, 1],
]
const SWITCH = [
  [1900, 0.006, 1],
  [3100, 0.004, 0.6],
  [720, 0.012, 0.7],
]

const samples = new Float64Array(SECONDS * RATE)
const noise = createNoise(71)
const chance = () => (noise() + 1) / 2

const buzz = (seconds, seed) => {
  const flutter = createNoise(seed)
  const slow = createLowPass()
  return Float64Array.from({ length: seconds * RATE }, (_, i) => {
    const time = i / RATE
    const tone = OVERTONES.reduce(
      (sum, loud, k) =>
        sum + loud * Math.sin(2 * Math.PI * MAINS * (k + 1) * time + k),
      0,
    )
    // It has a bad contact, and is never quite as loud.
    const shakes = 0.75 + 5 * slow(flutter(), 14)
    return (
      Math.tanh(tone) *
      shakes *
      smooth(time / 0.03) *
      smooth((seconds - time) / 0.06)
    )
  })
}

const snap = (dies) => {
  const low = createLowPass()
  return Float64Array.from({ length: 8 * dies * RATE }, (_, i) => {
    const each = noise()
    // What is left without its low part is dry.
    return (each - low(each, 1800)) * Math.exp(-i / RATE / dies)
  })
}

FITS.forEach(([from, to, loud], i) =>
  put(samples, from, buzz(to - from, 40 + i), 0.26 * loud),
)
for (const [at, loud] of SPARKS)
  for (let i = 0; i < SNAPS.count; i += 1) {
    const share = i / SNAPS.count
    const size = loud * (1 - 0.6 * share) * (0.4 + 0.6 * chance())
    put(
      samples,
      at + SNAPS.within * (share + 0.08 * chance()),
      snap(SNAPS.dies * (0.5 + chance())),
      0.9 * size,
    )
  }
CLICKS.forEach(([at, loud], i) => {
  const click = struck(SWITCH, 0.0004, 90 + i)
  put(samples, at, click, 0.5 * loud)
  // It springs back a little.
  put(samples, at + 0.045, click, 0.2 * loud)
})

write("sparks", loudest(ended(pressed(samples, 1.6), 0.004, 0.02), PEAK))
