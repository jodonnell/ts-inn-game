/*
 * Makes the chatter of wind-up teeth on a floorboard, for the séance:
 *
 *   node scripts/make-chatter.mjs
 *
 * It writes assets/sfx/chatter.wav, the same every time, a loop without a seam. Change
 * the numbers here, run it again, and test/ui/chatter.test.ts checks it.
 */
import { loudest, put, struck } from "./things.mjs"
import { RATE, write } from "./wav.mjs"

const SECONDS = 2
const PEAK = 0.5
/** So many bites in all, evenly, as from a spring. */
const BITES = 20

/** Hard plastic, [hertz, seconds it takes to die, how loud], */
const TEETH = [
  [2350, 0.012, 1],
  [3700, 0.008, 0.6],
  [1240, 0.016, 0.5],
]
/** and the board under it, which knocks with every other. */
const BOARD = [
  [210, 0.03, 1],
  [430, 0.02, 0.5],
]

const samples = new Float64Array(SECONDS * RATE)
for (let i = 0; i < BITES; i += 1) {
  const at = ((i + 0.1) * SECONDS) / BITES
  put(samples, at, struck(TEETH, 0.001, i + 1), i % 2 === 0 ? 1 : 0.7)
  if (i % 2 === 0) put(samples, at, struck(BOARD, 0.004, i + 50), 1.2)
}
write("chatter", loudest(samples, PEAK))
