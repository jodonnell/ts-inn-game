/*
 * Makes the bark of an enormous, friendly dog:
 *
 *   node scripts/make-bark.mjs
 *
 * It writes assets/sfx/bark.wav, the same every time. It is one deep "woof": the mouth
 * opens wide and shuts again, and his voice leaps up and falls with it.
 */
import { put } from "./things.mjs"
import { lineOf, speak } from "./throat.mjs"
import { RATE, smooth, write } from "./wav.mjs"

const SECONDS = 0.42
const PEAK = 0.85

/** What his mouth lets through while it is nearly shut, and wide open. */
const WU = [
  [280, 140, 1],
  [620, 200, 0.4],
  [1900, 500, 0.08],
  [2900, 700, 0.04],
]
const AH = [
  [430, 260, 1],
  [900, 300, 0.5],
  [2100, 500, 0.25],
  [3200, 800, 0.12],
]
/** How far open it is. */
const openAt = lineOf([
  [0, 0.1],
  [0.05, 0.9],
  [0.12, 1],
  [0.24, 0.25],
  [SECONDS, 0],
])
const height = lineOf([
  [0, 120],
  [0.04, 235],
  [0.1, 250],
  [0.2, 165],
  [SECONDS, 95],
])

const bark = speak({
  seconds: SECONDS,
  seed: 25,
  tilt: 1.5,
  pitch: height,
  mouth: (time) =>
    WU.map((formant, i) =>
      formant.map((each, j) => each + (AH[i][j] - each) * openAt(time)),
    ),
  loud: (time) =>
    smooth(time / 0.018) * smooth((0.3 - time) / 0.2) * (0.5 + openAt(time)),
  // The breath that comes out with it, and after it
  breath: (time) =>
    0.35 * smooth(time / 0.01) * smooth((SECONDS - 0.03 - time) / 0.3),
  rough: () => 0.35,
})
const most = bark.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
const samples = new Float64Array(Math.round((SECONDS + 0.03) * RATE))
put(samples, 0, bark, PEAK / most)
write("bark", samples)
