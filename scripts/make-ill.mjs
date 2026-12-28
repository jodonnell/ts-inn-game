/*
 * Makes what is heard of a guest with a fever:
 *
 *   node scripts/make-ill.mjs
 *
 * It writes these in assets/sfx, the same every time:
 *
 *   ill.wav   three dry coughs from under a quilt, the last with a bit of a voice
 *   car.wav   a small car that comes near, or drives off: its motor, and its tyres on gravel
 */
import { lineOf, speak } from "./throat.mjs"
import { loudest } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

/** When each cough bursts out, and how hard. */
const COUGHS = [
  [0.12, 0.8],
  [0.5, 1],
  [1.05, 0.65],
]
const SECONDS = 1.7
/** Of each cough: a burst as the throat opens, and what follows of it. */
const coughing = (points) =>
  lineOf([
    [0, 0],
    ...COUGHS.flatMap(([at, size]) =>
      points.map(([after, value]) => [at + after, value * size]),
    ),
  ])
const ill = speak({
  ...{ seconds: SECONDS, seed: 67, tilt: 1.6, highest: 4200 },
  pitch: (time) => 190 - 25 * time,
  mouth: () => [
    [560, 160, 1],
    [1250, 220, 0.7],
    [2500, 380, 0.35],
  ],
  loud: coughing([
    [-0.01, 0],
    [0.015, 0.5],
    [0.09, 0.22],
    [0.22, 0],
  ]),
  breath: coughing([
    [-0.01, 0],
    [0.01, 1],
    [0.07, 0.5],
    [0.24, 0],
  ]),
  rough: () => 0.8,
})
write(
  "ill",
  loudest(ill, 0.7).map(
    (each, i) => each * smooth((SECONDS - 0.02 - i / RATE) / 0.1),
  ),
)

const [LASTS, NEAREST] = [5, 2.4]
const noise = createNoise(71)
const [first, second, stones] = Array.from({ length: 3 }, createLowPass)
let turn = 0
const car = samplesOf(LASTS, (time) => {
  const near = swell(time, 0.1, NEAREST, 2.3)
  // It is higher as it comes than as it goes.
  const hertz = 62 + 10 * smooth((NEAREST + 0.6 - time) / 1.2)
  turn += (2 * Math.PI * hertz) / RATE
  const motor =
    Math.sin(turn) + 0.6 * Math.sin(2 * turn) + 0.3 * Math.sin(3 * turn + 0.4)
  const each = noise()
  const road = second(first(each, 700), 900)
  const crunch = stones(each, 2600) * (noise() > 0.93 ? 1 : 0.12)
  return near * (0.35 * motor + 1.1 * road + 0.5 * crunch)
})
write(
  "car",
  loudest(car, 0.6).map(
    (each, i) => each * smooth((LASTS - 0.02 - i / RATE) / 0.4),
  ),
)
