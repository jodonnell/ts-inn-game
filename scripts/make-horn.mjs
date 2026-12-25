/*
 * Makes the horn of the taxi that waits for a guest who has vanished:
 *
 *   node scripts/make-horn.mjs
 *
 * It writes assets/sfx/horn.wav, the same every time. Change the numbers here,
 * run it again, and test/ui/horn.test.ts checks that it is still short and soft.
 */
import { loudest } from "./things.mjs"
import { samplesOf, smooth, write } from "./wav.mjs"

/** When each of the two honks starts and ends, in seconds: a short one, and a longer. */
const HONKS = [
  [0.02, 0.17],
  [0.3, 0.75],
]
const SECONDS = 0.9
const PEAK = 0.5

/** How long one takes to come and to go. */
const RISE = 0.015
const FALL = 0.05

/** Its two horns, in hertz, a third apart, with overtones that make them brassy. */
const HORNS = [392, 494]
const OVERTONES = [1, 0.6, 0.45, 0.25, 0.12]

const loudAt = (time) =>
  HONKS.reduce(
    (sum, [start, end]) =>
      sum + smooth((time - start) / RISE) * smooth((end + FALL - time) / FALL),
    0,
  )

const at = (time) =>
  HORNS.reduce(
    (sum, hertz) =>
      sum +
      OVERTONES.reduce(
        (all, size, i) =>
          all + size * Math.sin(2 * Math.PI * hertz * (i + 1) * time + i),
        0,
      ),
    0,
  ) * loudAt(time)

write("horn", loudest(samplesOf(SECONDS, at), PEAK))
