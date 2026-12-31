/*
 * Makes the sound of a glass that is put down:
 *
 *   node scripts/make-clink.mjs
 *
 * It writes assets/sfx/clink.wav, the same every time.
 */
import { finished, put, struck } from "./things.mjs"
import { RATE, write } from "./wav.mjs"

/** A glass on a wooden top. */
const clink = () => {
  const out = new Float64Array(Math.round(0.6 * RATE))
  const glass = [
    [2380, 0.07, 1],
    [3920, 0.05, 0.6],
    [5870, 0.03, 0.35],
  ]
  put(
    out,
    0.002,
    struck(
      [
        [190, 0.03, 1],
        [330, 0.02, 0.6],
      ],
      0.002,
      5,
    ),
    0.6,
  )
  put(out, 0.002, struck(glass, 0.001, 6), 0.5)
  return finished(out, 0.6)
}

write("clink", clink())
