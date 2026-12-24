/*
 * Makes the cash register that rings up a guest's payment in the report on a day: its
 * keys go down with a clack, and then its bell rings.
 *
 *   node scripts/make-register.mjs
 *
 * It writes assets/sfx/register.wav, the same every time. Change the numbers here, run
 * it again, and test/ui/register.test.ts checks what it is still to be.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const SECONDS = 1.1
const PEAK = 0.7

/** The keys, and the drawer after them: when, how loud, and how dull in hertz. */
const CLACKS = [
  [0.004, 0.9, 1500],
  [0.055, 0.6, 1100],
]
/** The bell: when it is struck, and each part's pitch, loudness and how long it rings. */
const STRUCK = 0.1
const PARTS = [
  [2093, 1, 0.3],
  [2637, 0.7, 0.26],
  [4190, 0.4, 0.16],
  [5588, 0.22, 0.1],
  [7902, 0.1, 0.05],
]

const noise = createNoise(7)
const lows = CLACKS.map(() => createLowPass())
const samples = Array.from({ length: Math.round(SECONDS * RATE) }, (_, i) => {
  const time = i / RATE
  const hiss = noise()
  const clacks = CLACKS.reduce(
    (sum, [at, loud, dull], each) =>
      sum + 3 * loud * lows[each](hiss, dull) * swell(time, at, 0.001, 0.012),
    0,
  )
  const bell = PARTS.reduce(
    (sum, [pitch, loud, fall]) =>
      sum +
      0.5 *
        loud *
        swell(time, STRUCK, 0.002, fall) *
        Math.sin(2 * Math.PI * pitch * (time - STRUCK)),
    0,
  )
  return (clacks + bell) * smooth((SECONDS - 0.02 - time) / 0.3)
})
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "register",
  samples.map((each) => (PEAK * each) / most),
)
