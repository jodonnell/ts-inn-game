/*
 * Makes a low roll, out of nothing but noise, for wheels that come by outside:
 *
 *   node scripts/make-rumble.mjs
 *
 * It writes assets/sfx/rumble.wav, the same every time. Change the numbers here and run it again.
 */
import { pressed } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const createHighPass = () => {
  const low = createLowPass()
  return (value, hertz) => value - low(value, hertz)
}

/**
 * The roll: low noise that swells and sinks again and again, as the sound of
 * each part of it comes from further off. `hertz` says how low it is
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

/** Puts it together: no louder than `peak`, and silent at both ends. */
const render = (seconds, at, peak) => {
  const samples = samplesOf(seconds, at)
  // Rounded off at the top
  return pressed(samples, 1.8).map((each, i) => {
    const ends =
      smooth(i / (0.004 * RATE)) * smooth((samples.length - 1 - i) / RATE)
    return each * ends * peak
  })
}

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
