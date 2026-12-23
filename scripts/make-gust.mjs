/*
 * Makes the gust of wind that throws the front door open:
 *
 *   node scripts/make-gust.mjs
 *
 * It writes assets/sfx/gust.wav, the same every time. In seconds:
 *
 *   0     the wind rises, and howls in the gap of the door
 *   0.75  the door shakes on its latch, faster and faster
 *   1.6   it flies open and bangs against the wall
 *   1.87  it bounces, and once more at 2.05; its handle rattles until about 2.7
 *   1.6   the wind is inside, and sinks until it is over at 4.4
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

const SECONDS = 4.4
const PEAK = 0.88
/** When the door hits the wall */
const BANG = 1.6

const chanceOf = (noise) => () => (noise() + 1) / 2
const samplesOf = (at) =>
  Array.from({ length: Math.round(SECONDS * RATE) }, (_, i) => at(i / RATE))

/** The wind itself, brighter the stronger it blows. It never blows evenly. */
const windOf = () => {
  const [noise, waver] = [createNoise(31), createNoise(32)]
  const [one, two, under, deeper, slow, slower] = Array.from(
    { length: 6 },
    createLowPass,
  )
  const strength = lineOf([
    [0, 0],
    [0.4, 0.3],
    [1, 0.55],
    [BANG - 0.15, 0.85],
    [BANG - 0.03, 0.6],
    [BANG + 0.2, 1],
    [2.1, 0.75],
    [2.6, 0.58],
    [3.1, 0.45],
    [3.8, 0.2],
    [SECONDS, 0],
  ])
  return samplesOf((time) => {
    const blows = strength(time) * (1 + 16 * slower(slow(waver(), 4), 6))
    const hertz = 250 + 1500 * blows ** 1.5
    const air = two(one(noise(), hertz), 1.4 * hertz)
    const low = under(air, 90)
    return Math.max(0, blows) * (air - low - deeper(air - low, 90))
  })
}

/** What howls in the gap: each its seed, its hertz over time, and how loud it is. */
const HOWLS = [
  [
    41,
    [
      [0, 260],
      [0.7, 340],
      [1.2, 520],
      [1.55, 760],
      [1.7, 420],
      [2.4, 330],
      [4.4, 230],
    ],
    1,
  ],
  [
    43,
    [
      [0, 480],
      [0.8, 610],
      [1.3, 980],
      [1.55, 1380],
      [1.75, 700],
      [4.4, 430],
    ],
    0.4,
  ],
]
const howlOf = ([seed, points, size]) => {
  const [noise, waver] = [createNoise(seed), createNoise(seed + 1)]
  const [one, two, slow, slower] = [
    createResonance(),
    createResonance(),
    createLowPass(),
    createLowPass(),
  ]
  const hertz = lineOf(points)
  const loud = lineOf([
    [0, 0],
    [0.5, 0.3],
    [1.1, 0.7],
    [BANG - 0.05, 1],
    [BANG + 0.1, 0.3],
    [2.6, 0.22],
    [3.6, 0.08],
    [SECONDS, 0],
  ])
  return samplesOf((time) => {
    const at = hertz(time) * (1 + 9 * slower(slow(waver(), 5), 5))
    return size * loud(time) * two(one(noise(), at, 0.09 * at), at, 0.12 * at)
  })
}

/** A big door of thick boards, the wall it hits, and its iron handle. No two in tune. */
const DOOR = [
  [58, 0.13, 1],
  [83, 0.11, 1],
  [121, 0.085, 0.9],
  [167, 0.07, 0.8],
  [236, 0.05, 0.7],
  [331, 0.036, 0.6],
  [447, 0.028, 0.5],
  [612, 0.02, 0.42],
  [873, 0.014, 0.36],
  [1240, 0.009, 0.3],
  [1810, 0.006, 0.2],
]
const LATCH = [
  [212, 0.02, 0.5],
  [418, 0.014, 0.8],
  [690, 0.01, 0.7],
  [1130, 0.008, 0.5],
  [1730, 0.012, 0.35],
  [2660, 0.009, 0.25],
]
const HANDLE = [
  [1370, 0.03, 0.6],
  [2190, 0.024, 0.8],
  [3240, 0.018, 0.6],
  [4710, 0.012, 0.35],
]
/** The splinter of it: a burst of noise as wood meets wall */
const crackOf = (seed, hertz, fall) => {
  const noise = createNoise(seed)
  const [one, two, under] = Array.from({ length: 3 }, createLowPass)
  return Array.from({ length: Math.round(9 * fall * RATE) }, (_, i) => {
    const sharp = two(one(noise(), hertz), 1.6 * hertz)
    return (sharp - under(sharp, 150)) * swell(i / RATE, 0, 0.0015, fall)
  })
}

const door = new Float64Array(Math.round(SECONDS * RATE))
const chance = chanceOf(createNoise(51))
// It shakes on its latch: from now and then to all the time.
let seed = 60
for (let time = 0.75; time < BANG - 0.06;) {
  const near = (time - 0.75) / (BANG - 0.75)
  put(
    door,
    time,
    struck(LATCH, 0.0012, (seed += 1)),
    (0.07 + 0.13 * near) * (0.5 + 0.5 * chance()),
  )
  put(
    door,
    time,
    struck(DOOR.slice(2, 7), 0.004, (seed += 1)),
    0.04 + 0.08 * near,
  )
  time += (0.15 - 0.095 * near) * (0.75 + 0.5 * chance())
}
/** Each time it hits the wall: when, how loud, and how dull. */
const BLOWS = [
  [BANG, 1, 5200],
  [BANG + 0.27, 0.5, 2300],
  [BANG + 0.45, 0.28, 1500],
]
for (const [at, size, hertz] of BLOWS) {
  put(
    door,
    at,
    struck(DOOR, size === 1 ? 0.0012 : 0.003, (seed += 1)),
    0.34 * size,
  )
  put(door, at, loudest(crackOf((seed += 1), hertz, 0.022), 1), 0.85 * size)
  // The boards give a little later than the edge.
  put(
    door,
    at + 0.011,
    loudest(crackOf((seed += 1), 0.4 * hertz, 0.05), 1),
    0.5 * size,
  )
}
// Its handle and its hinges rattle on, less and less.
for (let time = BANG + 0.03, gap = 0.045; time < BANG + 1.1; gap *= 1.035) {
  const left = Math.exp(-(time - BANG) / 0.38)
  put(
    door,
    time,
    struck(HANDLE, 0.0006, (seed += 1)),
    0.2 * left * (0.4 + 0.6 * chance()),
  )
  put(
    door,
    time,
    struck(LATCH, 0.001, (seed += 1)),
    0.24 * left * (0.4 + 0.6 * chance()),
  )
  time += gap * (0.7 + 0.6 * chance())
}

const howls = HOWLS.map(howlOf).reduce((sum, each) =>
  sum.map((one, i) => one + each[i]),
)
const [air, howl] = [loudest(windOf(), 1), loudest(howls, 0.4)]
const wind = pressed(
  air.map((each, i) => each + howl[i]),
  1.6,
)
const hall = roomOf(door, { seconds: 0.7, dull: 2600 })
const wood = pressed(
  door.map((each, i) => each + 0.4 * hall[i]),
  2.6,
)
// The bang stands out: the wind is what is around it.
const all = wood.map((each, i) => each + 0.36 * wind[i])
write("gust", loudest(ended(all, 0.01, 0.25), PEAK))
