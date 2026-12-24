/*
 * Makes the sounds of a toilet that has run over, out of noise and bubbles:
 *
 *   node scripts/make-flood.mjs
 *
 * It writes assets/sfx/flood.wav, water that runs and gurgles, which plays over and over
 * as its end goes on into its start, and assets/sfx/drain.wav, the last of it as it is
 * sucked down. Both are the same every time. Change the numbers here, run it again, and
 * test/ui/flood.test.ts checks what can be told of them without listening.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const TAU = 2 * Math.PI

/** So that the loudest of it is this loud. */
const peakedAt = (peak, samples) => {
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each) => (peak * each) / most)
}

/**
 * Adds a bubble that comes up: a round tone that slides up as it dies away. One that is
 * still heard at the end goes on at the start.
 */
const addBubble = (samples, { at, hertz, size, seconds, slide }) => {
  const start = Math.floor(at * RATE)
  let turn = 0
  for (let j = 0; j < seconds * RATE; j += 1) {
    const share = j / (seconds * RATE)
    turn += (TAU * hertz * (1 + slide * share * share)) / RATE
    const loud = smooth(share / 0.12) * (1 - smooth((share - 0.25) / 0.75))
    // A little of the octave has it sound hollow.
    samples[(start + j) % samples.length] +=
      size * loud * (Math.sin(turn) + 0.25 * Math.sin(2 * turn))
  }
}

const FLOOD = { seconds: 6, blend: 0.8, peak: 0.45 }
/** What runs over the rim: it is never as bright for long. */
const WASH = { low: 700, high: 1700, under: 260, size: 1.1 }
/** Small bubbles all the time, and now and then a few big ones after another. */
const BLIPS = { perSecond: 11, size: 0.09, from: 380, to: 1100 }
const GLUGS = [
  { at: 0.35, times: 4 },
  { at: 1.9, times: 3 },
  { at: 3.1, times: 5 },
  { at: 4.8, times: 3 },
]
const GLUG = { every: 0.15, size: 0.3, from: 170, to: 260 }

const makeFlood = () => {
  const length = FLOOD.seconds * RATE
  const blend = Math.round(FLOOD.blend * RATE)
  const noise = createNoise(71)
  const chance = () => (noise() + 1) / 2
  const [one, two, under] = Array.from({ length: 3 }, createLowPass)
  const long = Array.from({ length: length + blend }, (_, i) => {
    const time = i / RATE
    const sways =
      0.5 +
      0.28 * Math.sin(TAU * 0.7 * time) +
      0.22 * Math.sin(TAU * 1.9 * time + 1)
    const hertz = WASH.low + (WASH.high - WASH.low) * sways
    const water = two(one(noise(), hertz), hertz)
    return (water - under(water, WASH.under)) * (0.75 + 0.25 * sways)
  })
  const samples = long.slice(0, length).map((each, i) => {
    if (i >= blend) return WASH.size * each
    const turn = (Math.PI / 2) * (i / blend)
    const both = each * Math.sin(turn) + long[length + i] * Math.cos(turn)
    return WASH.size * both
  })
  for (let i = 0; i < BLIPS.perSecond * FLOOD.seconds; i += 1)
    addBubble(samples, {
      at: chance() * FLOOD.seconds,
      hertz: BLIPS.from * (BLIPS.to / BLIPS.from) ** chance(),
      size: BLIPS.size * (0.3 + 0.7 * chance()),
      seconds: 0.05 + 0.04 * chance(),
      slide: 0.6,
    })
  for (const { at, times } of GLUGS)
    for (let i = 0; i < times; i += 1)
      addBubble(samples, {
        at: at + GLUG.every * (i + 0.3 * chance()),
        hertz: GLUG.from + (GLUG.to - GLUG.from) * chance(),
        size: GLUG.size * (0.6 + 0.4 * chance()),
        seconds: 0.13,
        slide: 0.8,
      })
  return peakedAt(FLOOD.peak, samples)
}

const DRAIN = { seconds: 2.6, peak: 0.8 }
/** It goes down in gulps, faster and higher as less is left, */
const GULPS = { first: 0.24, last: 0.075, until: 1.75, from: 130, to: 330 }
/** with air that is sucked in between them, */
const SUCK = { from: 0.5, until: 2.0, low: 500, high: 2100, size: 1.5 }
/** and a last big one. */
const LAST = [
  { at: 2.02, hertz: 210, size: 0.6 },
  { at: 2.2, hertz: 120, size: 0.95 },
]

const makeDrain = () => {
  const samples = Array.from({ length: DRAIN.seconds * RATE }, () => 0)
  const noise = createNoise(83)
  const chance = () => (noise() + 1) / 2
  const [one, two, under] = Array.from({ length: 3 }, createLowPass)
  for (let at = 0.02; at < GULPS.until;) {
    const share = at / GULPS.until
    const every = GULPS.first + (GULPS.last - GULPS.first) * share
    addBubble(samples, {
      ...{ at, slide: 0.9, seconds: every * 1.15 },
      hertz:
        GULPS.from * (GULPS.to / GULPS.from) ** share * (0.9 + 0.2 * chance()),
      size: 0.5 + 0.3 * chance(),
    })
    at += every * (0.9 + 0.2 * chance())
  }
  LAST.forEach((each) =>
    addBubble(samples, { ...each, seconds: 0.26, slide: 1 }),
  )
  return peakedAt(
    DRAIN.peak,
    samples.map((each, i) => {
      const time = i / RATE
      const share = (time - SUCK.from) / (SUCK.until - SUCK.from)
      const hertz = SUCK.low + (SUCK.high - SUCK.low) * smooth(share)
      const air = two(one(noise(), hertz), hertz)
      const loud = smooth(share / 0.7) * (1 - smooth((share - 0.88) / 0.12))
      // It flutters as water gets in its way.
      const flutter = 0.55 + 0.45 * Math.sin(TAU * (9 + 5 * share) * time)
      return each + SUCK.size * (air - under(air, 250)) * loud * flutter
    }),
  )
}

write("flood", makeFlood())
write("drain", makeDrain())
