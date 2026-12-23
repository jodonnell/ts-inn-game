/*
 * Makes the big old coach that pulls up outside:
 *
 *   node scripts/make-bus.mjs
 *
 * It writes assets/sfx/bus.wav, the same every time. Rain isn't in it, as the game has
 * its own; only the water that the tyres throw up. In seconds:
 *
 *   0    far off, and coming closer; it changes down at 1.5
 *   2.3  its brakes squeal, until it stands at 3.9 and rocks once
 *   3.9  it idles
 *   4.8  its brakes let their air go
 *   6    its door hisses open, and knocks against its end at 6.75
 *   7.4  it sinks into the distance, and is gone at 8.8: play what comes next over that
 */
import { createResonance, lineOf } from "./throat.mjs"
import { ended, loudest, pressed, put, roomOf, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const SECONDS = 8.8
const PEAK = 0.85
const STANDS = 3.9
const LENGTH = Math.round(SECONDS * RATE)

const samplesOf = (at) =>
  Float64Array.from({ length: LENGTH }, (_, i) => at(i / RATE))
const noise = createNoise(11)
const chance = () => (noise() + 1) / 2

/** How often one of its six cylinders fires in a second: it falls to an idle. */
const firing = lineOf([
  [0, 66],
  [1.4, 60],
  [1.5, 52],
  [1.65, 74],
  [2.3, 68],
  [3.4, 40],
  [STANDS - 0.15, 27],
  [STANDS + 0.25, 33],
  [STANDS + 0.6, 30],
  [SECONDS, 30],
])
/** How hard it pulls: less as soon as it brakes */
const pulls = lineOf([
  [0, 1],
  [1.4, 1],
  [1.5, 0.45],
  [1.7, 0.95],
  [2.3, 0.75],
  [2.6, 0.5],
  [STANDS, 0.55],
  [SECONDS, 0.55],
])
/** No two cylinders fire alike, which is what makes it an old one. */
const CYLINDERS = [1, 0.72, 0.9, 0.62, 1.05, 0.8]
const THUMP = [
  [68, 0.02, 0.5],
  [97, 0.018, 0.75],
  [148, 0.013, 0.9],
  [233, 0.01, 0.8],
  [371, 0.007, 0.6],
  [560, 0.005, 0.45],
]
const CLATTER = [
  [820, 0.003, 0.5],
  [1340, 0.0016, 0.8],
  [2150, 0.001, 0.8],
  [3300, 0.0008, 0.5],
]
/** What burns in it: a short rough burst */
const burstOf = (seed) => {
  const rough = createNoise(seed)
  const [one, two, under] = Array.from({ length: 3 }, createLowPass)
  return Array.from({ length: Math.round(0.05 * RATE) }, (_, i) => {
    const sound = two(one(rough(), 2600), 1800)
    return (sound - under(sound, 220)) * swell(i / RATE, 0, 0.001, 0.007)
  })
}
const engine = new Float64Array(LENGTH)
for (let time = 0, i = 0; time < SECONDS; i += 1) {
  const size = CYLINDERS[i % 6] * (0.85 + 0.3 * chance())
  put(
    engine,
    time,
    struck(THUMP, 0.002, 1000 + 3 * i),
    0.5 * size * pulls(time),
  )
  put(engine, time + 0.002, struck(CLATTER, 0.0004, 1001 + 3 * i), 0.4 * size)
  put(engine, time + 0.001, burstOf(1002 + 3 * i), 1.9 * size * pulls(time))
  time += (1 + 0.03 * noise()) / firing(time)
}
// The air it draws in, and the fan
const [draws, drawn, under] = [
  createLowPass(),
  createLowPass(),
  createLowPass(),
]
const breath = samplesOf((time) => {
  const air = drawn(draws(noise(), 500), 900)
  return (air - under(air, 120)) * (0.35 + 0.65 * pulls(time)) * 0.5
})

const near = lineOf([
  [0, 0.1],
  [1, 0.3],
  [2.2, 0.55],
  [3.2, 0.9],
  [STANDS, 1],
  [7.4, 1],
  [SECONDS, 0.35],
])
/** What is far off is dull. */
const [first, second] = [createLowPass(), createLowPass()]
const far = (each, i) => {
  const close = near(i / RATE)
  const hertz = 260 + 5200 * close ** 1.6
  return close * second(first(each, hertz), 1.5 * hertz)
}

/** Tyres on a wet road */
const speed = lineOf([
  [0, 1],
  [2.3, 0.8],
  [STANDS, 0],
  [SECONDS, 0],
])
const [spray, sprays, low] = [createLowPass(), createLowPass(), createLowPass()]
const tyres = samplesOf((time) => {
  const hertz = 900 + 3800 * speed(time)
  const wet = sprays(spray(noise(), hertz), hertz)
  return (wet - low(wet, 500)) * speed(time) ** 1.4
})

/** Its brakes: iron that sings, sinks as it slows, and stutters before it stands. */
const SQUEAL = { from: 2.3, to: STANDS + 0.02 }
const height = lineOf([
  [2.3, 2380],
  [2.6, 2590],
  [3.2, 2470],
  [3.65, 2260],
  [STANDS, 1870],
])
const loudly = lineOf([
  [2.3, 0],
  [2.5, 0.55],
  [2.8, 0.8],
  [3.1, 0.5],
  [3.4, 1],
  [3.75, 0.9],
  [STANDS, 0],
])
const [shiver, shake] = [createLowPass(), createLowPass()]
let [one, other] = [0, 0]
const squeal = samplesOf((time) => {
  const trembles = shiver(noise(), 90)
  const grips = 1 + 11 * shake(noise(), 40)
  if (time < SQUEAL.from || time > SQUEAL.to) return 0
  const hertz = height(time) * (1 + 0.3 * trembles)
  one += (2 * Math.PI * hertz) / RATE
  // A second wheel, not in tune with the first
  other += (2 * Math.PI * 0.713 * hertz * (1 + 0.03 * trembles)) / RATE
  const stutter =
    1 -
    0.7 *
      smooth((time - 3.5) / 0.2) *
      (0.5 + 0.5 * Math.sin(2 * Math.PI * 17 * time))
  const sings =
    Math.sin(one) +
    0.4 * Math.sin(2 * one + 1) +
    0.2 * Math.sin(3 * one) +
    0.5 * Math.sin(other) +
    0.25 * Math.sin(2 * other)
  return sings * loudly(time) * Math.max(0.1, grips) * stutter
})

/** Air that is let go: when, how fast it comes and goes, how loud, and how it sounds. */
const HISSES = [
  // The brakes: all at once
  {
    at: 4.8,
    rise: 0.006,
    falls: 0.2,
    stops: 5.6,
    size: 1,
    hertz: [2600, 6200],
  },
  {
    at: 5.66,
    rise: 0.006,
    falls: 0.05,
    stops: 5.95,
    size: 0.4,
    hertz: [2600, 6200],
  },
  // The door: softer, and as long as it folds
  {
    at: 6,
    rise: 0.05,
    falls: 0.55,
    stops: 6.8,
    size: 0.55,
    hertz: [1700, 4300],
  },
]
const airs = HISSES.map(({ at, rise, falls, stops, size, hertz }) => {
  const bands = hertz.map(() => [createResonance(), createResonance()])
  return samplesOf((time) => {
    const blown = noise()
    // As there is less of it, it sinks.
    const sinks = 1 - 0.3 * smooth((time - at) / (stops - at))
    const sum = bands.reduce(
      (total, [a, b], i) =>
        total +
        (i ? -1 : 1) *
          b(
            a(blown, sinks * hertz[i], 0.9 * hertz[i]),
            sinks * hertz[i],
            hertz[i],
          ),
      0.12 * blown,
    )
    return (
      size * sum * swell(time, at, rise, falls) * smooth((stops - time) / 0.06)
    )
  })
})

/** What knocks: the springs as it stands, a valve, and the door at its end */
const BODY = [
  [71, 0.09, 1],
  [112, 0.06, 0.7],
  [187, 0.035, 0.5],
  [420, 0.015, 0.3],
]
const TIN = [
  [163, 0.03, 0.8],
  [391, 0.022, 0.8],
  [655, 0.018, 0.6],
  [1170, 0.012, 0.5],
  [2050, 0.008, 0.3],
]
const knocks = new Float64Array(LENGTH)
put(knocks, STANDS + 0.02, struck(BODY, 0.006, 3), 0.5)
put(knocks, STANDS + 0.4, struck(BODY, 0.01, 4), 0.25)
put(knocks, 4.79, struck(TIN, 0.0008, 5), 0.25)
put(knocks, 5.98, struck(TIN, 0.0008, 6), 0.3)
put(knocks, 6.75, struck(TIN, 0.001, 7), 0.55)
put(knocks, 6.76, struck(BODY, 0.003, 8), 0.4)
put(knocks, 6.86, struck(TIN, 0.001, 9), 0.2)

const motor = pressed(
  engine.map((each, i) => each + breath[i]),
  1.6,
).map(far)
const road = loudest(tyres, 0.3).map(far)
const iron = loudest(squeal, 0.3).map(far)
const air = loudest(
  airs.reduce((sum, each) => sum.map((x, i) => x + each[i])),
  0.62,
)
const dry = motor.map(
  (each, i) => 0.95 * each + road[i] + iron[i] + 0.8 * air[i] + 0.5 * knocks[i],
)
// The front of the house gives some of it back.
const wall = roomOf(dry, { seconds: 0.5, size: 1.6, dull: 2200 })
// Nobody's speakers play what is lower than 45 Hz.
const [rumble, deeper] = [createLowPass(), createLowPass()]
const all = dry.map((each, i) => {
  const sound = each + 0.25 * wall[i]
  const high = sound - rumble(sound, 45)
  return high - deeper(high, 45)
})
write("bus", loudest(ended(pressed(all, 2.2), 0.15, 0.9), PEAK))
