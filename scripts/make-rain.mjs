/*
 * Makes the sound of steady rain, out of noise and many small drops:
 *
 *   node scripts/make-rain.mjs
 *
 * It writes assets/sfx/rain.wav, the same every time, which plays over and over:
 * its end goes on into its start. Change the numbers here, run it again, and
 * test/ui/rain.test.ts checks that it is still steady, soft and without a seam.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const SECONDS = 5
/** For so long, what would come after its end fades out under its start. */
const BLEND_SECONDS = 1
const PEAK = 0.35

const LENGTH = SECONDS * RATE
const BLEND = BLEND_SECONDS * RATE

/** Bands of the wash: each keeps what is below so many hertz, and how much. */
const BANDS = [
  [600, 1],
  [1700, 0.5],
  [4200, 0.17],
]
/** What is lower than this sounds like wind, or thunder. */
const RUMBLE = 220

/** The rain far and near, that no drop is heard in. */
const createWash = (seed) => {
  const bands = BANDS.map(([hertz, size], i) => {
    const noise = createNoise(seed + i)
    const [one, two] = [createLowPass(), createLowPass()]
    return () => size * two(one(noise(), hertz), hertz * 1.5)
  })
  const [under, deeper] = [createLowPass(), createLowPass()]
  return () => {
    const sum = bands.reduce((total, band) => total + band(), 0)
    const high = sum - under(sum, RUMBLE)
    return high - deeper(high, RUMBLE)
  }
}

/** Drops that land near by: soft ticks, most of them small, some lower. */
const DROPS = { perSecond: 70, size: 0.2, from: 500, to: 2600 }
const DROP_SECONDS = 0.05

const addDrops = (samples, seed) => {
  const noise = createNoise(seed)
  const chance = () => (noise() + 1) / 2
  for (let i = 0; i < DROPS.perSecond * SECONDS; i += 1) {
    const start = Math.floor(chance() * LENGTH)
    const hertz = DROPS.from * (DROPS.to / DROPS.from) ** chance()
    const size = DROPS.size * (0.15 + 0.85 * chance() ** 4)
    const fall = 0.003 + 0.006 * chance()
    for (let j = 0; j < DROP_SECONDS * RATE; j += 1) {
      const time = j / RATE
      const ring = Math.sin(2 * Math.PI * hertz * time)
      const loud = smooth(time / 0.002) * Math.exp(-time / fall)
      // One that lands at the end is heard on at the start.
      samples[(start + j) % LENGTH] += size * ring * loud
    }
  }
}

const wash = createWash(31)
// The filters take a moment to fill.
for (let i = 0; i < RATE / 10; i += 1) wash()
const long = Array.from({ length: LENGTH + BLEND }, wash)
const samples = long.slice(0, LENGTH).map((each, i) => {
  if (i >= BLEND) return each
  // Two noises that have nothing in common: so blended, they stay as loud.
  const turn = (Math.PI / 2) * (i / BLEND)
  return each * Math.sin(turn) + long[LENGTH + i] * Math.cos(turn)
})
addDrops(samples, 47)

const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "rain",
  samples.map((each) => (PEAK * each) / most),
)
