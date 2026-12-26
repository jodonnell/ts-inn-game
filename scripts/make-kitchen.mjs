/*
 * Makes the sounds of breakfast in the kitchen:
 *
 *   node scripts/make-kitchen.mjs
 *
 * It writes to assets/sfx, the same every time: toaster.wav, a spring that throws up two
 * slices, and two loops, frying.wav of eggs whose whites are still wet, which bubble and spit
 * low, and sizzle.wav of what is ready, a thin high hiss that crackles. Change the numbers
 * here, run it again, and test/ui/kitchenSounds.test.ts checks them.
 */
import { finished, looped, loudest, put, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const toaster = () => {
  const noise = createNoise(41)
  const click = createLowPass()
  // The catch lets go, and the carriage bangs up against the top.
  const out = samplesOf(0.7, (time) => {
    const body = Math.sin(
      2 * Math.PI * (150 + 90 * Math.exp(-time / 0.02)) * time,
    )
    return (
      0.9 * swell(time, 0, 0.001, 0.006) * click(noise(), 5000) +
      0.8 * swell(time, 0.045, 0.002, 0.035) * body
    )
  })
  // The spring goes on for a little, and the slices land in their slots.
  const spring = struck(
    [
      ...[
        [1180, 0.07, 0.45],
        [1770, 0.05, 0.3],
        [2640, 0.035, 0.22],
      ],
      [3910, 0.02, 0.12],
    ],
    ...[0.0008, 7],
  )
  put(out, 0.045, spring, 0.8)
  const slices = struck([[260, 0.02, 0.6]], 0.003, 9)
  put(out, 0.2, slices, 0.5)
  put(out, 0.235, slices, 0.3)
  return finished(out, 0.8)
}

const SECONDS = 4
/** How long the end of a loop goes on under its start. */
const BLEND = 0.5

/** Hiss between two pitches, that comes and goes a little, with so many crackles a second. */
const inPan = ({ seed, low, high, hiss, crackles, crackle }) => {
  const noise = createNoise(seed)
  const chance = () => (noise() + 1) / 2
  const [top, bottom, slow] = Array.from({ length: 3 }, createLowPass)
  const long = samplesOf(SECONDS + BLEND, () => {
    const all = noise()
    const sway = 1 + 14 * slow(noise(), 5)
    return hiss * sway * (top(all, high) - bottom(all, low))
  })
  for (let i = 0; i < crackles * (SECONDS + BLEND); i += 1) {
    const { from, to, seconds } = crackle
    const hertz = from * (to / from) ** chance()
    const lasts = seconds * (0.5 + chance())
    const loud = crackle.loud * chance() ** 2
    const pop = samplesOf(
      4 * lasts,
      (time) =>
        Math.sin(2 * Math.PI * hertz * (1 + crackle.slide * time) * time) *
        smooth(time / (0.1 * lasts)) *
        Math.exp(-time / lasts),
    )
    put(long, chance() * (SECONDS + BLEND - 0.1), pop, loud)
  }
  return looped(long, SECONDS * RATE)
}

const RAW = {
  ...{ seed: 5, low: 250, high: 1300, hiss: 0.5, crackles: 45 },
  crackle: { from: 260, to: 900, seconds: 0.014, loud: 0.42, slide: 12 },
}
const READY = {
  ...{ seed: 6, low: 2600, high: 8000, hiss: 0.42, crackles: 26 },
  crackle: { from: 1900, to: 4800, seconds: 0.0025, loud: 0.55, slide: 0 },
}

write("toaster", toaster())
write("frying", loudest(inPan(RAW), 0.6))
write("sizzle", loudest(inPan(READY), 0.6))
