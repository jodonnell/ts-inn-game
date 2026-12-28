/*
 * Makes the sounds of breakfast in the kitchen:
 *
 *   node scripts/make-kitchen.mjs
 *
 * It writes to assets/sfx, the same every time: chopping.wav, a loop of the chef's knife on
 * his board, hammer.wav, one of a hammer on what is being built, toaster.wav, a spring that throws up two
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

/**
 * The knife of the chef: eight cuts on a board of wood, each with a little of the blade in it,
 * and then a scrape, as he pushes on what is cut. As fast as his hand goes: see `chop` in
 * src/render/jobPoses.ts.
 */
const chopping = () => {
  const noise = createNoise(23)
  const [soft, dull] = [createLowPass(), createLowPass()]
  const out = samplesOf(3, (time) => {
    const hiss = noise()
    return (
      0.35 * swell(time, 2.42, 0.08, 0.1) * (soft(hiss, 4200) - dull(hiss, 900))
    )
  })
  for (let i = 0; i < 8; i += 1) {
    const cut = struck(
      [
        [210 + 9 * (i % 3), 0.035, 0.8],
        [540 + 25 * (i % 2), 0.018, 0.4],
        [3100, 0.006, 0.14],
      ],
      ...[0.0015, 31 + i],
    )
    put(out, 0.06 + 0.3 * i, cut, 0.75 + 0.25 * noise())
  }
  return finished(out, 0.6)
}

/**
 * A hammer on nails in wood, a little higher the further each is in. It is as fast as the arm goes:
 * see `HAMMER` in src/render/jobPoses.ts.
 */
const hammer = () => {
  const blows = 9
  const apart = 1 / 1.8
  const out = samplesOf(blows * apart, () => 0)
  const noise = createNoise(29)
  for (let i = 0; i < blows; i += 1) {
    const further = 1 + 0.07 * (i % 3)
    const blow = struck(
      [
        [150 * further, 0.05, 0.9],
        [410 * further, 0.03, 0.5],
        [1850 * further, 0.05, 0.16],
        [2930 * further, 0.03, 0.09],
      ],
      ...[0.002, 61 + i],
    )
    put(out, 0.04 + apart * i, blow, 0.85 + 0.15 * noise())
  }
  return finished(out, 0.6)
}

write("chopping", chopping())
write("hammer", hammer())
write("toaster", toaster())
write("frying", loudest(inPan(RAW), 0.6))
write("sizzle", loudest(inPan(READY), 0.6))
