/*
 * Makes everything electric dying, and coming back:
 *
 *   node scripts/make-power.mjs
 *
 * It writes three files, the same every time. In seconds:
 *
 * - assets/sfx/power-out.wav: what always hums sags with the lamps at 0.35 and at 1.25,
 *   each with a spark, and surges at 1.7. From 2 on it runs down, and with it go the
 *   lamps, the furthest first: a clunk at 2, 2.2 and 2.4, each nearer. The times are
 *   those of BLACKOUT in src/sim/blackout.ts and LAMPS in src/render/powerCut.ts.
 * - assets/sfx/last-lamp.wav: the last and nearest clunk, right at the start, which is
 *   all that is heard of the dark.
 * - assets/sfx/power-on.wav: the lever of the fuse box goes up at 0.1, and falls in with
 *   a heavy clunk at 0.32. The hum starts at once, with a buzz, and rises until 1.9; then
 *   it fades away, as nobody hears it for long. The light can come at 0.32.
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

const PEAK = 0.85
const samplesOf = (seconds, at) =>
  Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) =>
    at(i / RATE),
  )

/** The mains hum twice as often as they turn: overtones, their loudness, from 100 Hz. */
const MAINS = [0.3, 0.8, 0.6, 0.85, 0.35, 0.5, 0.25, 0.3, 0.16, 0.2, 0.12, 0.14]
/** Motors of the icebox and the fans: how many times the pitch, and how loud. */
const MOTORS = [
  [1.48, 0.5],
  [2.93, 0.35],
  [4.41, 0.2],
  [6.07, 0.16],
  // They whine, which is what is heard to sink.
  [9.13, 0.3],
  [13.7, 0.16],
]

/**
 * All that hums, at so many hertz over time. `bright` lets the overtones through, from
 * 0 to 1, and `loud` is how loud it is.
 */
const humOf = (seconds, seed, hertz, bright, loud) => {
  const noise = createNoise(seed)
  const [wavers, whirs, whir] = [
    createLowPass(),
    createLowPass(),
    createResonance(),
  ]
  let turns = 0
  return samplesOf(seconds, (time) => {
    const pitch = hertz(time) * (1 + 0.15 * wavers(noise(), 4))
    turns += pitch / RATE
    const open = bright(time)
    const mains = MAINS.reduce(
      (sum, size, k) =>
        sum +
        size *
          open ** (k / 2.5) *
          Math.sin(2 * Math.PI * (k + 1) * turns + k * k),
      0,
    )
    const motors = MOTORS.reduce(
      (sum, [times, size], k) =>
        sum +
        size *
          open ** (k / 4) *
          Math.sin(
            2 * Math.PI * times * turns +
              0.6 * Math.sin(2 * Math.PI * 0.25 * turns),
          ),
      0,
    )
    const blades = whir(whirs(noise(), 1500), 5.5 * pitch, 3 * pitch)
    return loud(time) * (mains + motors + 1.5 * open * blades)
  })
}

const BOX = [
  [88, 0.06, 0.9],
  [137, 0.05, 1],
  [214, 0.035, 0.9],
  [343, 0.026, 0.8],
  [517, 0.02, 0.7],
  [866, 0.016, 0.6],
  [1290, 0.014, 0.45],
  [2130, 0.011, 0.35],
  [3370, 0.007, 0.2],
]
const LEVER = [
  [640, 0.009, 0.6],
  [1420, 0.012, 0.9],
  [2380, 0.01, 0.8],
  [3910, 0.007, 0.5],
]
const TICK = [
  [310, 0.012, 1],
  [720, 0.008, 0.7],
  [1650, 0.005, 0.4],
]

/** A spark: a snap, and then a spit that dies away */
const sparkOf = (seconds, seed, at, falls) => {
  const noise = createNoise(seed)
  const [one, under, spits] = Array.from({ length: 3 }, createLowPass)
  return samplesOf(seconds, (time) => {
    const sharp = one(noise(), 7000)
    const crackle = Math.max(0, 7 * spits(noise(), 120))
    return (
      (sharp - under(sharp, 300)) *
      (swell(time, at, 0.0008, 0.007) +
        0.3 * crackle * swell(time, at, 0.002, falls))
    )
  })
}

/** How strong the current is over time: [seconds, share], with a line from each to the next. */
const CURRENT = [
  ...[
    [0, 1],
    [0.1, 1],
    [0.35, 0.35],
    [0.6, 0.4],
    [0.8, 0.9],
    [1.05, 0.9],
  ],
  ...[
    [1.25, 0.3],
    [1.5, 0.35],
    [1.7, 1.35],
    [1.97, 1.35],
    [2.6, 0.2],
    [2.8, 0],
  ],
]
const currentAt = (time) => {
  const next = CURRENT.findIndex(([at]) => at > time)
  if (next < 1) return next === 0 ? CURRENT[0][1] : 0
  const [[from, before], [to, after]] = [CURRENT[next - 1], CURRENT[next]]
  return before + (after - before) * smooth((time - from) / (to - from))
}

/** One lamp goes out for good: a relay falls, deep and with nothing after it. */
const FALLS = [
  [61, 0.11, 1.3],
  [94, 0.09, 1],
  ...BOX.map(([hertz, dies, loud]) => [0.72 * hertz, 1.2 * dies, loud]),
]
const clunk = (seed) => {
  const sounds = new Float64Array(Math.round(0.9 * RATE))
  put(sounds, 0, loudest(struck(FALLS, 0.0008, seed), 1))
  put(sounds, 0.045, loudest(struck(BOX, 0.002, seed + 1), 0.25))
  return sounds
}

const out = () => {
  const SECONDS = 2.8
  const hum = humOf(
    SECONDS,
    21,
    (time) => 100 * (0.3 + 0.7 * currentAt(time)),
    (time) => Math.min(1, 0.45 + 0.5 * currentAt(time)),
    (time) =>
      smooth(time / 0.1) *
      (0.12 + 0.88 * currentAt(time)) *
      smooth((SECONDS - time) / 0.2),
  )
  const sounds = new Float64Array(hum.length)
  put(sounds, 0, loudest(hum, 0.32))
  // It sparks as it sags, and more so as it surges.
  put(sounds, 0, loudest(sparkOf(SECONDS, 22, 0.14, 0.09), 0.35))
  put(sounds, 0, loudest(sparkOf(SECONDS, 23, 1.08, 0.09), 0.4))
  put(sounds, 0, loudest(sparkOf(SECONDS, 24, 1.55, 0.12), 0.5))
  for (const [i, at] of [2, 2.2, 2.4].entries())
    put(sounds, at, clunk(50 + 10 * i), 0.8 + 0.15 * i)
  return sounds
}

const last = () => {
  const sounds = new Float64Array(Math.round(1.1 * RATE))
  put(sounds, 0, clunk(80))
  return sounds
}

const on = () => {
  const [SECONDS, UP, CLUNK, FULL] = [3.4, 0.1, 0.32, 1.9]
  const rises = (time) =>
    Math.min(1, Math.max(0, (time - CLUNK) / (FULL - CLUNK)))
  const hum = humOf(
    SECONDS,
    31,
    (time) => 100 * (0.25 + 0.75 * (1 - (1 - rises(time)) ** 2.2)),
    (time) => 0.45 + 0.55 * smooth(rises(time) / 0.9),
    (time) =>
      time < CLUNK
        ? 0
        : (0.45 + 0.55 * smooth(rises(time) / 0.7)) *
          smooth((time - CLUNK) / 0.03) *
          (1 - smooth((time - 2.1) / 1.25)),
  )
  const noise = createNoise(33)
  const [scrape, scraped] = [createResonance(), createResonance()]
  // The lever grates as it goes up.
  const grates = samplesOf(SECONDS, (time) => {
    const at = 1500 + 2400 * smooth((time - UP) / (CLUNK - UP))
    const teeth = Math.max(0, Math.sin(2 * Math.PI * 58 * time)) ** 3
    return (
      scraped(scrape(noise(), at, 700), at, 1200) *
      (0.3 + teeth) *
      smooth((time - UP) / 0.05) *
      smooth((CLUNK - time) / 0.03)
    )
  })
  const sounds = new Float64Array(hum.length)
  put(sounds, 0, loudest(hum, 0.5))
  put(sounds, 0, loudest(grates, 0.2))
  put(sounds, UP, loudest(struck(LEVER, 0.0008, 34), 0.3))
  put(sounds, CLUNK, loudest(struck(BOX, 0.0008, 35), 1))
  put(sounds, CLUNK + 0.004, loudest(struck(LEVER, 0.0005, 36), 0.5))
  // It springs back a little, and all that was left on comes on.
  put(sounds, CLUNK + 0.055, loudest(struck(BOX, 0.002, 37), 0.35))
  put(sounds, 0, loudest(sparkOf(SECONDS, 38, CLUNK, 0.05), 0.35))
  put(sounds, CLUNK + 0.42, loudest(struck(TICK, 0.0008, 39), 0.13))
  put(sounds, CLUNK + 0.61, loudest(struck(TICK, 0.0008, 40), 0.1))
  return sounds
}

const finished = (sounds) => {
  const cellar = roomOf(sounds, { seconds: 0.35, size: 0.6, dull: 2500 })
  const all = sounds.map((each, i) => each + 0.3 * cellar[i])
  return loudest(ended(pressed(all, 1.6), 0.004, 0.12), PEAK)
}
write("power-out", finished(out()))
write("last-lamp", finished(last()))
write("power-on", finished(on()))
