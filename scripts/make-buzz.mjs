/*
 * Makes the buzz of a phone on a wooden nightstand, for the texts of the opening
 * scene:
 *
 *   node scripts/make-buzz.mjs
 *
 * It writes assets/sfx/buzz.wav, the same every time. Change the numbers here,
 * run it again, and test/ui/phone.test.ts checks that it is still soft.
 */
import { RATE, smooth, write } from "./wav.mjs"

/** When each of the two buzzes starts and ends, in seconds. */
const BUZZES = [
  [0.01, 0.17],
  [0.35, 0.53],
]
const SECONDS = 0.7
const PEAK = 0.5

/** How long one takes to come and to go: the wood hums on for a moment. */
const RISE = 0.025
const FALL = 0.06

/** Its motor, in hertz, with overtones that small speakers can play too. */
const MOTOR = 148
const OVERTONES = [1, 0.75, 0.42, 0.3, 0.12, 0.06]

const loudAt = (time) =>
  BUZZES.reduce(
    (sum, [start, end]) =>
      sum + smooth((time - start) / RISE) * smooth((end + FALL - time) / FALL),
    0,
  )

/** The phone trembles on the wood, so no two moments are quite as loud. */
const tremble = (time) => 0.85 + 0.15 * Math.sin(2 * Math.PI * 23 * time)

const at = (time) =>
  OVERTONES.reduce(
    (sum, size, i) =>
      sum + size * Math.sin(2 * Math.PI * MOTOR * (i + 1) * time + i * i),
    0,
  ) *
  loudAt(time) *
  tremble(time)

const samples = Array.from({ length: Math.round(SECONDS * RATE) }, (_, i) =>
  at(i / RATE),
)
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "buzz",
  samples.map((each) => (PEAK * each) / most),
)
