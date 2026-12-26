/*
 * Makes the sounds of junk that is broken up with a sledgehammer:
 *
 *   node scripts/make-junk.mjs
 *
 * It writes three files to assets/sfx, the same every time: chop.wav, a blow on old wood,
 * which gives and splits, clang.wav, one on an iron bed, and crash.wav, a piece that falls
 * apart. Change the numbers here, run it again, and test/ui/junkSounds.test.ts checks them.
 */
import { finished, loudest, pressed, put, roomOf, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.85

/** What rings in a box of old boards, and in the frame of a bed: [hertz, dies in, how loud]. */
const BOARDS = [
  [118, 0.05, 1],
  [203, 0.04, 0.8],
  [347, 0.028, 0.6],
  [561, 0.018, 0.45],
  [930, 0.01, 0.3],
]
const FRAME = [
  [438, 0.1, 0.35],
  [1187, 0.13, 1],
  [1742, 0.09, 0.5],
  [2960, 0.05, 0.3],
]

/** Wood that splits: many tiny cracks, thick at first and then fewer. */
const splitting = (seconds, count, seed) => {
  const noise = createNoise(seed)
  const out = new Float64Array(Math.round(seconds * RATE))
  for (let i = 0; i < count; i += 1) {
    const share = Math.abs(noise())
    const at = 0.75 * seconds * share ** 1.8
    const hertz = 900 + 1500 * Math.abs(noise())
    const crack = struck(
      [
        [hertz, 0.0035, 1],
        [2.3 * hertz, 0.002, 0.6],
      ],
      0.0002,
      seed + i,
    )
    put(out, at, crack, (0.3 + 0.7 * Math.abs(noise())) * (1 - 0.7 * share))
  }
  return out
}

/** The weight of the hammer behind it. */
const thud = (seconds, from, to, dies, seed) => {
  const noise = createNoise(seed)
  const soft = createLowPass()
  let round = 0
  return samplesOf(seconds, (time) => {
    round += (to + (from - to) * Math.exp(-time / 0.02)) / RATE
    return (
      swell(time, 0.001, 0.003, dies) * Math.sin(2 * Math.PI * round) +
      1.6 * swell(time, 0.001, 0.001, 0.012) * soft(noise(), 1600)
    )
  })
}

/** With the stone walls of the cellar around it. */
const inCellar = (samples, share) => {
  const walls = roomOf(samples, { seconds: 0.45, size: 0.7, dull: 2600 })
  return samples.map((each, i) => each + share * walls[i])
}

const chop = () => {
  const out = new Float64Array(Math.round(0.42 * RATE))
  put(out, 0.002, loudest(thud(0.3, 150, 62, 0.05, 5), 0.8))
  put(out, 0.002, loudest(struck(BOARDS, 0.0008, 11), 0.7))
  put(out, 0.014, loudest(splitting(0.24, 26, 31), 0.55))
  return finished(pressed(inCellar(out, 0.16), 1.5), PEAK)
}

const clang = () => {
  const out = new Float64Array(Math.round(0.7 * RATE))
  put(out, 0.002, loudest(thud(0.2, 170, 80, 0.03, 7), 0.5))
  put(out, 0.002, loudest(struck(FRAME, 0.0005, 17), 0.8))
  // It jumps on the floor, and its slats knock.
  put(out, 0.085, loudest(struck(FRAME, 0.0009, 23), 0.24))
  put(out, 0.12, loudest(struck(BOARDS, 0.001, 29), 0.2))
  return finished(inCellar(out, 0.14), 0.8)
}

/** When each big part of it comes down, and how hard. */
const LANDS = [
  [0.02, 1],
  [0.11, 0.8],
  [0.19, 0.95],
  [0.33, 0.55],
  [0.46, 0.4],
  [0.66, 0.24],
  [0.83, 0.13],
]
const crash = () => {
  const out = new Float64Array(Math.round(1.45 * RATE))
  put(out, 0.002, loudest(splitting(0.6, 80, 47), 0.7))
  LANDS.forEach(([at, hard], i) => {
    const own = BOARDS.map(([hertz, dies, loud]) => [
      hertz * (1 + 0.22 * ((i * 3) % 4)),
      ...[1.2 * dies, loud],
    ])
    put(out, at, loudest(struck(own, 0.0008, 61 + i), 0.7), hard)
    put(out, at, loudest(thud(0.4, 130, 50, 0.08, 71 + i), 0.75), hard)
  })
  // Dust and crumbs that trickle down after it
  const noise = createNoise(97)
  const dry = createLowPass()
  const trickle = samplesOf(1.4, (time) => {
    const grain = noise()
    const falls = swell(time, 0.12, 0.12, 0.28)
    return falls * dry(Math.abs(noise()) > 0.8 ? grain : 0.15 * grain, 2800)
  })
  put(out, 0, loudest(trickle, 0.2))
  return finished(pressed(inCellar(out, 0.2), 1.8), PEAK)
}

write("chop", chop())
write("clang", clang())
write("crash", crash())
