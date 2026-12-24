/*
 * Makes the sounds of a heavy old wooden door. As it opens, its handle turns, the
 * latch lets go with a clack, and it swings almost silently. As it shuts, it swings
 * and then meets its frame, lower and heavier, and the latch falls in.
 *
 *   node scripts/make-door.mjs
 *
 * It writes assets/sfx/unlatch.wav, latch.wav and slam.wav, the same every time. Change
 * the numbers here, run it again, and test/ui/door.test.ts and mouse.test.ts check them.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.7

/** As long as the door takes to swing, in seconds, as in src/render. */
const SWING = 0.5

/** How loud the hinge creaks as the door opens, next to the latch: 0 is not at all. */
const CREAK = 0.08
/** How loud the air is that the door moves. */
const AIR = 0.05

/**
 * What rings when it is struck: at how many hertz, for how many seconds, and how
 * loud. No two are in tune with each other, or it would sound like a bell.
 */
const WOOD = [
  { hertz: 94, dies: 0.03, loud: 0.3 },
  { hertz: 141, dies: 0.028, loud: 0.45 },
  { hertz: 203, dies: 0.022, loud: 0.6 },
  { hertz: 287, dies: 0.016, loud: 0.65 },
  { hertz: 418, dies: 0.013, loud: 1 },
  { hertz: 593, dies: 0.009, loud: 0.95 },
  { hertz: 871, dies: 0.006, loud: 0.85 },
  { hertz: 1290, dies: 0.004, loud: 0.7 },
]
const METAL = [
  { hertz: 1630, dies: 0.005, loud: 1 },
  { hertz: 2470, dies: 0.004, loud: 0.8 },
  { hertz: 3710, dies: 0.003, loud: 0.5 },
]

/** Walls that the sound comes back from: how many seconds late, and how loud. */
const WALLS = [
  [0.013, 0.22],
  [0.021, 0.16],
  [0.034, 0.12],
  [0.047, 0.08],
  [0.069, 0.05],
]

const samplesOf = (seconds, at) =>
  Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE))

const mix = (...parts) =>
  parts[0].map((_, i) => parts.reduce((sum, part) => sum + part[i], 0))

/**
 * Rough knocks. Each comes `at` a time, lasts `long` seconds, and holds nothing
 * much over so many `hertz`: the harder what knocks, the higher.
 */
const knocks = (seconds, seed, all) => {
  const noise = createNoise(seed)
  const passes = all.map(createLowPass)
  return samplesOf(seconds, (time) =>
    all.reduce(
      (sum, { at, long, hertz, loud }, i) =>
        sum + passes[i](loud * noise() * swell(time, at, 0.0005, long), hertz),
      0,
    ),
  )
}

/** How a body of these parts rings as it is struck so, with the strike itself. */
const ringing = (body, struck) =>
  mix(
    struck,
    ...body.map(({ hertz, dies, loud }) => {
      const kept = Math.exp(-1 / (dies * RATE))
      const angle = (2 * Math.PI * hertz) / RATE
      let [one, two] = [0, 0]
      return struck.map((each) => {
        const now =
          loud * Math.sin(angle) * each +
          2 * kept * Math.cos(angle) * one -
          kept ** 2 * two
        two = one
        one = now
        return now
      })
    }),
  )

/** The air that the door moves, loudest in the middle of its swing. */
const airOf = (seconds, seed) => {
  const noise = createNoise(seed)
  const [over, more, under] = Array.from({ length: 3 }, createLowPass)
  return samplesOf(seconds, (time) => {
    const breath = more(over(noise(), 500), 500)
    const swing = Math.sin(Math.PI * Math.min(1, time / SWING)) ** 2
    return (breath - under(breath, 120)) * swing
  })
}

/** A few ticks of a hinge that sticks and slips, never evenly. */
const creaks = (seconds) => {
  const noise = createNoise(11)
  const ticks = []
  for (let at = 0.17; at < 0.4; at += 0.021 + 0.011 * noise()) {
    const loud =
      Math.sin((Math.PI * (at - 0.15)) / 0.27) * (0.7 + 0.3 * noise())
    ticks.push({ at, long: 0.001, hertz: 1500, loud })
  }
  return ringing(WOOD.slice(2), knocks(seconds, 12, ticks))
}

const loudest = (samples, peak) => {
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each) => (peak * each) / most)
}

/** As loud as its loudest, in a room, and silent at its end. */
const finished = (samples, peak = PEAK) => {
  const dull = WALLS.map(createLowPass)
  const inRoom = samples.map((each, i) =>
    WALLS.reduce((sum, [late, loud], wall) => {
      const before = samples[i - Math.round(late * RATE)] ?? 0
      return sum + loud * dull[wall](before, 1200)
    }, each),
  )
  const seconds = samples.length / RATE
  return loudest(
    inRoom.map((each, i) => each * smooth((seconds - 0.012 - i / RATE) / 0.12)),
    peak,
  )
}

const scaled = (samples, by) => samples.map((each) => by * each)

const unlatch = () => {
  const SECONDS = 0.6
  const wood = knocks(SECONDS, 3, [
    // The handle turns, the latch lets go, and springs back.
    { at: 0.001, long: 0.002, hertz: 700, loud: 0.3 },
    { at: 0.026, long: 0.003, hertz: 2000, loud: 1 },
    { at: 0.058, long: 0.002, hertz: 900, loud: 0.4 },
  ])
  const metal = knocks(SECONDS, 4, [
    { at: 0.001, long: 0.002, hertz: 1500, loud: 0.25 },
    { at: 0.026, long: 0.002, hertz: 4000, loud: 0.8 },
    { at: 0.058, long: 0.002, hertz: 3000, loud: 0.4 },
  ])
  const clack = loudest(mix(ringing(WOOD, wood), ringing(METAL, metal)), 1)
  return finished(
    mix(
      clack,
      scaled(loudest(airOf(SECONDS, 5), 1), AIR),
      scaled(loudest(creaks(SECONDS), 1), CREAK),
    ),
  )
}

const latch = () => {
  const SECONDS = 0.75
  /** When it meets the frame. */
  const SHUT = SWING - 0.04
  const wood = knocks(SECONDS, 27, [
    { at: SHUT, long: 0.005, hertz: 380, loud: 1 },
    { at: SHUT + 0.012, long: 0.004, hertz: 380, loud: 0.4 },
    { at: SHUT + 0.03, long: 0.002, hertz: 900, loud: 0.15 },
  ])
  const metal = knocks(SECONDS, 22, [
    { at: SHUT + 0.03, long: 0.002, hertz: 3500, loud: 0.45 },
  ])
  const thud = loudest(mix(ringing(WOOD, wood), ringing(METAL, metal)), 1)
  return finished(mix(thud, scaled(loudest(airOf(SECONDS, 23), 1), AIR)))
}

/** Thrown shut by somebody who runs for their life. */
const slam = () => {
  const SECONDS = 0.95
  const SHUT = SWING - 0.09
  const wood = knocks(SECONDS, 31, [
    { at: SHUT, long: 0.011, hertz: 420, loud: 1 },
    { at: SHUT + 0.016, long: 0.008, hertz: 420, loud: 0.7 },
    // It rattles in its frame.
    { at: SHUT + 0.055, long: 0.005, hertz: 600, loud: 0.35 },
    { at: SHUT + 0.1, long: 0.004, hertz: 600, loud: 0.18 },
  ])
  const metal = knocks(SECONDS, 32, [
    { at: SHUT + 0.01, long: 0.003, hertz: 3500, loud: 0.5 },
    { at: SHUT + 0.06, long: 0.002, hertz: 3000, loud: 0.3 },
  ])
  const heavy = WOOD.map((part) => ({ ...part, dies: 2.2 * part.dies }))
  const thud = loudest(mix(ringing(heavy, wood), ringing(METAL, metal)), 1)
  return finished(mix(thud, scaled(loudest(airOf(SECONDS, 33), 1), AIR)), 0.95)
}

write("unlatch", unlatch())
write("latch", latch())
write("slam", slam())
