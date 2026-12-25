/*
 * Makes the garbage truck that is heard out in the street, and never seen:
 *
 *   node scripts/make-truck.mjs
 *
 * It writes assets/sfx/truck.wav, the same every time. In seconds:
 *
 *   0    far off, and coming closer, with its brakes at 3.8 until it stands at 5
 *   5.2  its brakes let their air go
 *   5.8  its lift whines as it takes the bin up
 *   8    the bin is knocked empty against its edge, which `TRUCK_EMPTIES_AFTER` in
 *        src/session/sounds/truck.ts goes by, and once more
 *   8.9  the lift sets it down
 *   10   it drives off, and is gone at 13
 */
import { lineOf } from "./throat.mjs"
import { ended, loudest, pressed, put, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  swell,
  write,
} from "./wav.mjs"

const SECONDS = 13
const PEAK = 0.85
const LENGTH = SECONDS * RATE

const noise = createNoise(23)
const firing = lineOf([
  ...[
    [0, 62],
    [2, 56],
    [2.1, 70],
    [3.8, 60],
    [5, 27],
    [5.7, 27],
  ],
  // It pulls for its lift
  ...[
    [6, 44],
    [9.6, 42],
    [9.9, 30],
    [10.4, 58],
    [11.2, 74],
    [11.3, 52],
  ],
  [SECONDS, 72],
])
const pulls = lineOf([
  ...[
    [0, 1],
    [3.6, 0.9],
    [4, 0.5],
    [5.8, 0.5],
    [6, 0.8],
    [9.6, 0.7],
  ],
  ...[
    [9.9, 0.5],
    [10.2, 1],
    [SECONDS, 1],
  ],
])
const near = lineOf([
  ...[
    [0, 0.06],
    [1.5, 0.2],
    [3.5, 0.6],
    [5, 1],
    [10.2, 1],
    [11.4, 0.5],
  ],
  ...[
    [12.4, 0.15],
    [SECONDS, 0.04],
  ],
])

const THUMP = [
  ...[
    [74, 0.02, 0.6],
    [108, 0.018, 0.8],
    [163, 0.013, 0.9],
  ],
  ...[
    [251, 0.01, 0.8],
    [402, 0.007, 0.5],
  ],
]
const RATTLE = [
  ...[
    [910, 0.003, 0.5],
    [1490, 0.0016, 0.7],
    [2400, 0.001, 0.6],
  ],
]
const engine = new Float64Array(LENGTH)
for (let time = 0, i = 0; time < SECONDS - 0.1; i += 1) {
  const size = [1, 0.7, 0.95, 0.65, 1.05, 0.8][i % 6]
  put(engine, time, struck(THUMP, 0.002, 3000 + 2 * i), size * pulls(time))
  put(engine, time, struck(RATTLE, 0.0004, 3001 + 2 * i), 0.35 * size)
  time += (1 + 0.03 * noise()) / firing(time)
}

/** The oil in its lift: a whine that climbs with the bin, and sinks again. */
const pitch = lineOf([
  [5.8, 310],
  [7.8, 560],
  [8.7, 560],
  [9.7, 330],
])
let turn = 0
const lift = samplesOf(SECONDS, (time) => {
  if (time < 5.8 || time > 9.7) return 0
  turn += (2 * Math.PI * pitch(time)) / RATE
  const edge = Math.min(1, (time - 5.8) / 0.15, (9.7 - time) / 0.15)
  const rests = time > 8.6 && time < 8.8 ? 0.3 : 1
  return edge * rests * (Math.sin(turn) + 0.5 * Math.sin(2.01 * turn))
})

const [soft, softer] = [createLowPass(), createLowPass()]
const air = samplesOf(SECONDS, (time) => {
  const rough = noise()
  return (rough - soft(rough, 1800)) * swell(time, 5.2, 0.01, 0.12)
})
/** The brakes sing as it comes to a stand. */
let sung = 0
const squeal = samplesOf(SECONDS, (time) => {
  if (time < 3.8 || time > 5) return 0
  sung += (2 * Math.PI * (2050 - 260 * (time - 3.8))) / RATE
  return Math.sin(sung) * Math.min(1, (time - 3.8) / 0.4, (5 - time) / 0.1)
})

const BIN = [
  ...[
    [141, 0.12, 1],
    [287, 0.1, 0.9],
    [463, 0.08, 0.7],
    [742, 0.06, 0.6],
  ],
  ...[
    [1190, 0.045, 0.5],
    [1880, 0.03, 0.35],
  ],
]
const knocks = new Float64Array(LENGTH)
put(knocks, 6.1, struck(BIN, 0.001, 31), 0.3)
put(knocks, 8, struck(BIN, 0.001, 32), 1)
put(knocks, 8.42, struck(BIN, 0.001, 33), 0.7)
put(knocks, 9.7, struck(BIN, 0.002, 34), 0.35)
/** The bags that tumble out */
const bags = samplesOf(
  SECONDS,
  (time) =>
    softer(noise(), 900) *
    (swell(time, 8.05, 0.03, 0.12) + 0.7 * swell(time, 8.3, 0.03, 0.15)),
)

const [first, second] = [createLowPass(), createLowPass()]
const motor = loudest(engine, 1)
const [iron, tumble, hiss] = [
  loudest(knocks, 0.95),
  loudest(bags, 0.5),
  loudest(air, 0.35),
]
const all = motor.map((each, i) => {
  const close = near(i / RATE)
  const hertz = 260 + 5200 * close ** 1.6
  const sound =
    0.5 * each + 0.05 * lift[i] + 0.06 * squeal[i] + hiss[i] + tumble[i]
  return close * second(first(sound + iron[i], hertz), 1.5 * hertz)
})
write("truck", loudest(ended(pressed(all, 1.4), 0.15, 0.6), PEAK))
