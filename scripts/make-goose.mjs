/*
 * Makes the honks and the hisses of an angry goose:
 *
 *   node scripts/make-goose.mjs
 *
 * It writes assets/sfx/goose.wav, the same every time: one after another, each silent
 * at both ends, for one to be played at a time. In seconds, from when to how long:
 *
 *   honks:  0 (0.42)  1 (0.32)  2 (0.55)  3 (0.8, two)  4 (0.95, three)  5 (0.7, long)
 *   hisses: 6 (0.95)  7.2 (0.6, twice as sudden)
 *
 * A honk breaks: a low "ah" first, and then the voice leaps up into a "honk", which
 * sinks as the breath runs out.
 */
import { createResonance, lineOf, speak } from "./throat.mjs"
import { createNoise, RATE, smooth, write } from "./wav.mjs"

const SECONDS = 8
const PEAK = 0.8

/** The neck is long, and the beak lets out most between 1 and 2 kHz. */
const AH = [
  [620, 260, 0.25],
  [1080, 220, 1],
  [1700, 320, 0.6],
  [2900, 500, 0.35],
  [4300, 900, 0.15],
]
const HONK = [
  [560, 260, 0.1],
  [1240, 210, 0.9],
  [1900, 280, 1],
  [3150, 520, 0.55],
  [4700, 900, 0.25],
]

/**
 * Every honk by its cries: when each starts and how long it is, its hertz at first
 * and after the break, where that comes as a share of it, how loud it is, and how much
 * higher its mouth sounds: no two times is the beak as far open.
 */
const HONKS = [
  [[0, 0.42, 330, 560, 0.33, 1, 1]],
  [[0, 0.32, 390, 660, 0.25, 0.95, 1.08]],
  [[0, 0.55, 280, 490, 0.42, 1, 0.9]],
  [
    [0, 0.34, 340, 570, 0.32, 0.9, 0.97],
    [0.42, 0.38, 360, 650, 0.27, 1, 1.06],
  ],
  [
    [0, 0.25, 380, 600, 0.24, 0.85, 1],
    [0.32, 0.25, 390, 660, 0.24, 0.92, 1.05],
    [0.63, 0.32, 400, 730, 0.22, 1, 1.12],
  ],
  [[0, 0.7, 270, 540, 0.24, 1, 0.95]],
]

const cry = ([, seconds, low, high, share, size, beak], seed) => {
  const leap = share * seconds
  const height = lineOf([
    [0, 0.8 * low],
    [0.03, low],
    [leap, 1.06 * low],
    [leap + 0.014, 1.05 * high],
    [leap + 0.05, high],
    [0.8 * seconds, 0.94 * high],
    [seconds, 0.66 * high],
  ])
  const broken = (time) => smooth((time - leap) / 0.014)
  // The voice catches for a moment as it leaps.
  const caught = (time) => Math.exp(-(((time - leap - 0.004) / 0.009) ** 2))
  return speak({
    seconds,
    seed,
    tilt: 0.55,
    pitch: (time) =>
      height(time) * (1 + 0.012 * Math.sin(2 * Math.PI * 31 * time)),
    mouth: (time) =>
      AH.map((formant, i) =>
        formant.map(
          (each, j) =>
            (each + (HONK[i][j] - each) * broken(time)) * (j === 0 ? beak : 1),
        ),
      ),
    loud: (time) =>
      size *
      smooth(time / 0.02) *
      smooth((seconds - time) / (0.3 * seconds)) *
      (0.6 + 0.4 * broken(time)) *
      (1 - 0.6 * caught(time)),
    breath: (time) =>
      0.12 * size * smooth(time / 0.01) * smooth((seconds - time) / 0.08) +
      0.35 * caught(time),
    rough: (time) =>
      0.75 -
      0.4 * smooth((time - leap) / 0.05) +
      0.5 * smooth((time - 0.75 * seconds) / 0.1),
  })
}

/** When each hiss starts, how long it takes, comes and goes, and how loud it is. */
const HISSES = [
  [6, 0.95, 0.12, 0.45, 0.5],
  [7.2, 0.6, 0.03, 0.4, 0.62],
]
/** Air through an open throat, with the wet rattle of its tongue */
const hiss = ([, seconds, rise, fall, size], seed) => {
  const noise = createNoise(seed)
  const wet = createNoise(seed + 1)
  // Every second one the other way round, or they would cancel where they meet.
  const bands = [
    [1500, 900, 0.35],
    [2700, 1300, -1],
    [4400, 2200, 0.9],
    [7200, 3000, -0.5],
  ].map(([hertz, width, much]) => {
    const [one, two] = [createResonance(), createResonance()]
    return (x, up) => much * two(one(x, up * hertz, width), up * hertz, width)
  })
  let flap = 1
  let to = 1
  return Array.from({ length: Math.round(seconds * RATE) }, (_, i) => {
    const time = i / RATE
    if (i % 300 === 0) to = 0.7 + 0.3 * wet()
    flap += 0.02 * (to - flap)
    const x = noise()
    const up =
      0.85 +
      0.25 * smooth(time / (0.4 * seconds)) -
      0.2 * smooth((time - 0.5 * seconds) / (0.5 * seconds))
    return (
      size *
      flap *
      smooth(time / rise) *
      smooth((seconds - time) / fall) *
      bands.reduce((sum, band) => sum + band(x, up), 0)
    )
  })
}

const samples = new Float64Array(SECONDS * RATE)
const put = (at, sound, size) => {
  const start = Math.round(at * RATE)
  sound.forEach((each, i) => void (samples[start + i] += size * each))
}
const mostOf = (sound) =>
  sound.reduce((max, each) => Math.max(max, Math.abs(each)), 0)

HONKS.forEach((cries, i) =>
  cries.forEach((each, j) => {
    const sound = cry(each, 100 * i + 10 * j + 1)
    put(i + each[0], sound, (PEAK * each[5]) / mostOf(sound))
  }),
)
HISSES.forEach((each, i) => {
  const sound = hiss(each, 900 + 10 * i)
  put(each[0], sound, (PEAK * each[4]) / mostOf(sound))
})
write("goose", samples)
