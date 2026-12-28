/*
 * Makes the cough of the scrubber as its filter is full:
 *
 *   node scripts/make-cough.mjs
 *
 * It writes assets/sfx/cough.wav, the same every time: its motor chokes twice, with air that
 * doesn't get through and a panel that rattles, and picks up again.
 */
import { finished, struck, put } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  swell,
  write,
} from "./wav.mjs"

const [SECONDS, PEAK] = [1.7, 0.75]
/** When it chokes, and how hard. */
const COUGHS = [
  [0.05, 1],
  [0.42, 0.75],
]

const noise = createNoise(23)
const [high, low] = Array.from({ length: 2 }, createLowPass)
let turn = 0
const samples = samplesOf(SECONDS, (time) => {
  const chokes = COUGHS.reduce(
    (sum, [at, size]) => sum + size * swell(time, at, 0.025, 0.085),
    0,
  )
  // The motor drags, and gets back to its pitch.
  const hertz = 98 * (1 - 0.45 * Math.min(1, chokes) - 0.25 * (time < 0.7))
  turn += (2 * Math.PI * hertz) / RATE
  const motor = Math.sin(turn) + 0.5 * Math.sin(2 * turn)
  const goes = Math.min(1, Math.max(0, (time - 0.7) / 0.5)) * (1.7 - time)
  const each = high(noise(), 1500)
  const air = each - low(each, 260)
  return 2.6 * chokes * air + 0.35 * chokes * motor + 0.16 * goes * motor
})
const rattle = struck(
  [
    [412, 0.05, 0.5],
    [977, 0.035, 0.35],
    [1630, 0.02, 0.2],
  ],
  0.002,
  7,
)
for (const [at, size] of COUGHS)
  for (let i = 0; i < 4; i += 1)
    put(samples, at + 0.03 + 0.045 * i, rattle, 0.16 * size * 0.75 ** i)

write("cough", finished(samples, PEAK))
