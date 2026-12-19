/*
 * Makes the game's thunder, out of nothing but noise:
 *
 *   node scripts/make-thunder.mjs
 *
 * It writes assets/sfx/thunderclap.wav, for near strikes, and rumble.wav, for
 * far ones. Both come out the same every time. Change the numbers here, run it
 * again, and test/ui/thunder.test.ts checks that nothing clips or clicks.
 */
/* global console */
import { writeFileSync } from "node:fs"

/** Samples a second: enough, as thunder has nothing over 10 kHz to lose. */
const RATE = 22050

/** Anything from -1 to 1, the same every time (mulberry32, as in the game). */
const createNoise = (seed) => {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 31 - 1
  }
}

/** Keeps what is lower than this many hertz, gently. Call for each sample. */
const createLowPass = () => {
  let kept = 0
  return (value, hertz) =>
    (kept += (value - kept) * (1 - Math.exp((-2 * Math.PI * hertz) / RATE)))
}
const createHighPass = () => {
  const low = createLowPass()
  return (value, hertz) => value - low(value, hertz)
}

const smooth = (share) => {
  const t = Math.min(1, Math.max(0, share))
  return t * t * (3 - 2 * t)
}

/** Goes up in `rise` seconds from `start`, and then dies away. */
const swell = (time, start, rise, fall) =>
  time < start
    ? 0
    : smooth((time - start) / rise) *
      Math.exp(-Math.max(0, time - start - rise) / fall)

/**
 * The roll: low noise that swells and sinks again and again, as the sound of
 * each part of the lightning comes from further off. `hertz` says how low it is
 * at each time, and `rolls` when each swell starts, how long it takes to come
 * and to go, and how loud it is.
 */
const createRoll = (seed, rolls, hertz) => {
  const noise = createNoise(seed)
  const [one, two, three] = Array.from({ length: 3 }, createLowPass)
  // Nobody's speakers play what is lower, and it would only use up loudness.
  const [high, higher] = Array.from({ length: 2 }, createHighPass)
  const flutter = createLowPass()
  const flutters = createNoise(seed + 1)
  return (time) => {
    const at = hertz(time)
    const low = three(two(one(noise(), at), at), at * 1.5)
    const loud = rolls.reduce(
      (sum, [start, rise, fall, size]) =>
        sum + size * swell(time, start, rise, fall),
      0,
    )
    const uneven = 1 + 14 * flutter(flutters(), 5)
    return higher(high(low, 32), 32) * loud * Math.max(0.35, uneven)
  }
}

/** The crack: short bursts of noise on each other's heels, duller by and by. */
const createCrack = (seed, bursts) => {
  const noise = createNoise(seed)
  const lows = bursts.map(() => [createLowPass(), createLowPass()])
  const high = createHighPass()
  return (time) => {
    const white = noise()
    const sum = bursts.reduce((total, [start, size, hertz, fall], i) => {
      const [one, two] = lows[i]
      const dull = two(one(white, hertz), hertz * 1.6)
      return total + size * dull * swell(time, start, 0.004, fall)
    }, 0)
    return high(sum, 90)
  }
}

/** Puts it together: no louder than `peak`, and silent at both ends. */
const render = (seconds, at, peak) => {
  const samples = Array.from({ length: Math.round(seconds * RATE) }, (_, i) =>
    at(i / RATE),
  )
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each, i) => {
    const ends =
      smooth(i / (0.004 * RATE)) * smooth((samples.length - 1 - i) / RATE)
    // Rounded off at the top, so that the roll isn't lost beside the crack.
    const round = Math.tanh((1.8 * each) / most) / Math.tanh(1.8)
    return round * ends * peak
  })
}

const write = (name, samples) => {
  const file = new Uint8Array(44 + 2 * samples.length)
  const view = new DataView(file.buffer)
  const text = (at, letters) =>
    [...letters].forEach((each, i) => view.setUint8(at + i, each.charCodeAt(0)))
  text(0, "RIFF")
  view.setUint32(4, file.length - 8, true)
  text(8, "WAVEfmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, 2 * RATE, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, 2 * samples.length, true)
  samples.forEach((each, i) =>
    view.setInt16(44 + 2 * i, Math.round(each * 32767), true),
  )
  const path = new URL(`../assets/sfx/${name}.wav`, import.meta.url)
  writeFileSync(path, file)
  console.log(`${path.pathname}: ${(file.length / 1024).toFixed(0)} kB`)
}

// In seconds, sizes and hertz: see `createCrack` and `createRoll`.
const crack = createCrack(5, [
  [0, 0.5, 5200, 0.02],
  [0.035, 1.5, 4200, 0.045],
  [0.09, 0.9, 3000, 0.05],
  [0.17, 1.2, 2200, 0.08],
  [0.3, 0.7, 1300, 0.16],
  [0.52, 0.45, 800, 0.25],
])
const nearRoll = createRoll(
  11,
  [
    [0.04, 0.12, 0.7, 9],
    [0.7, 0.35, 0.6, 5],
    [1.7, 0.4, 0.8, 3.4],
    [3, 0.5, 0.7, 1.4],
  ],
  (time) => 110 + 260 * Math.exp(-time / 0.8),
)
write(
  "thunderclap",
  render(6, (time) => crack(time) + nearRoll(time), 0.85),
)

const farRoll = createRoll(
  23,
  [
    [0, 0.9, 0.7, 2.6],
    [1.1, 0.7, 0.9, 4],
    [2.6, 0.6, 0.8, 2.4],
    [4.1, 0.7, 0.8, 1.2],
  ],
  (time) => 140 + 110 * Math.exp(-time / 2.5),
)
write("rumble", render(7.5, farRoll, 0.7))
