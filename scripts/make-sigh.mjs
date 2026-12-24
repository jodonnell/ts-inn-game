/*
 * Makes the sigh of the players once the children have left:
 *
 *   node scripts/make-sigh.mjs
 *
 * It writes assets/sfx/sigh.wav, the same every time: a long breath in through the nose,
 * a moment of nothing, and then all of it out again with a voice that gives up on the way.
 * They are seen to let go at `SIGH.lets` in src/sim/morningAfter.ts, and
 * test/ui/sigh.test.ts checks that it is then heard.
 */
import { lineOf, speak } from "./throat.mjs"
import { RATE, smooth, write } from "./wav.mjs"

const SECONDS = 3.1
const PEAK = 0.75

const samples = speak({
  seconds: SECONDS,
  seed: 41,
  tilt: 1.7,
  highest: 5000,
  pitch: lineOf([
    [1.1, 176],
    [1.35, 168],
    [2, 122],
    [2.7, 88],
  ]),
  // From the nose to "haaah", which closes to "uh"
  mouth: (time) => {
    const opens = smooth((time - 1) / 0.12)
    const shuts = smooth((time - 1.6) / 1)
    return [
      [420 + 330 * opens - 260 * shuts, 130, 1],
      [1500 - 280 * opens - 120 * shuts, 160, 0.6],
      [2700, 260, 0.25],
    ]
  },
  loud: lineOf([
    [1.12, 0],
    [1.3, 0.8],
    [1.6, 0.6],
    [2.2, 0.2],
    [2.6, 0],
  ]),
  breath: lineOf([
    [0, 0],
    [0.5, 0.1],
    [0.85, 0.16],
    [0.98, 0],
    [1.08, 0],
    [1.2, 0.5],
    [1.7, 0.34],
    [2.4, 0.09],
    [2.95, 0],
  ]),
  // The voice creaks as it runs out
  rough: lineOf([
    [1.5, 0.05],
    [2.5, 0.7],
  ]),
})
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "sigh",
  Array.from(
    samples,
    (each, i) =>
      ((PEAK * each) / most) * smooth((SECONDS - 0.02 - i / RATE) / 0.1),
  ),
)
