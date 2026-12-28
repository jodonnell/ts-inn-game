/*
 * Makes the generator in the lean-to, which tries to go on without fuel:
 *
 *   node scripts/make-generator.mjs
 *
 * It writes assets/sfx/generator-coughs.wav, the same every time: a few strokes that come
 * ever slower, each with less behind it, and a rattle as it gives up.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  write,
} from "./wav.mjs"
import { ended, pressed, put, roomOf, struck } from "./things.mjs"

const PEAK = 0.8

/** One stroke of the engine: a thump in its exhaust, and the hiss after it. */
const strokeOf = (hertz, size, seed) => {
  const noise = createNoise(seed)
  const [dull, soft] = [createLowPass(), createLowPass()]
  let turns = 0
  return samplesOf(0.24, (time) => {
    turns += (hertz * (1 + 1.1 * Math.exp(-time / 0.02))) / RATE
    const thump = Math.sin(2 * Math.PI * turns) * Math.exp(-time / 0.06)
    const body =
      Math.sin(2 * Math.PI * 2.02 * turns + 0.7) * Math.exp(-time / 0.045)
    const puff = dull(noise(), 700) * Math.exp(-time / 0.05)
    const hiss = soft(noise(), 2600) * Math.exp(-time / 0.09)
    const comes = smooth(time / 0.004)
    return size * comes * (thump + 0.5 * body + 1.6 * puff + 0.22 * hiss)
  })
}

/** When each stroke comes, and how much there is behind it. */
const STROKES = [
  [0.02, 0.75],
  [0.13, 1],
  [0.25, 0.95],
  [0.39, 0.8],
  [0.57, 0.62],
  [0.8, 0.42],
]
/** Its housing, as it shakes itself to a stop. */
const TIN = [
  [212, 0.05, 0.9],
  [391, 0.04, 0.8],
  [688, 0.03, 0.6],
  [1130, 0.02, 0.35],
]

const all = samplesOf(1.9, () => 0)
STROKES.forEach(([at, size], i) => {
  put(all, at, strokeOf(74 - 4 * i, size, 11 + i))
  put(all, at + 0.012, struck(TIN, 0.5, 31 + i), 0.16 * size)
})
for (const [i, at] of [1.02, 1.1, 1.21, 1.36].entries())
  put(all, at, struck(TIN, 0.4, 51 + i), 0.2 - 0.04 * i)

write(
  "generator-coughs",
  ended(
    pressed(roomOf(all, { seconds: 0.35, size: 0.35, dull: 1800 }), 1.6).map(
      (each) => PEAK * each,
    ),
    0.005,
    0.2,
  ),
)
