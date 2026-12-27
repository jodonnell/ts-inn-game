/*
 * Makes all that is heard of those who hunt outside:
 *
 *   node scripts/make-hunters.mjs
 *
 * It writes assets/sfx/hunter-*.wav, the same every time. Change the numbers here, run it
 * again, and test/outside/combat/ui/raid/hunterNoises.test.ts checks them.
 */
import { finished, pressed, put, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

/** Noise between two pitches */
const band = (seed) => {
  const noise = createNoise(seed)
  const [low, high] = [createLowPass(), createLowPass()]
  return (from, to) => {
    const each = high(noise(), to)
    return each - low(each, from)
  }
}
/** A tone whose pitch falls from one to another, quickly at first. */
const falling = (from, to, quick) => {
  let turn = 0
  return (time) =>
    Math.sin(
      (turn +=
        (2 * Math.PI * (to + (from - to) * Math.exp(-time / quick))) / RATE),
    )
}
const make = (name, samples, peak) =>
  write(`hunter-${name}`, finished(samples, peak))

/* ---- Clay ---- */

/** A wet hand of clay that is put down hard, and sucked up again. */
const slap = (seed, hard) => {
  const [flat, wet] = [band(seed), band(seed + 1)]
  const thud = falling(150, 58, 0.03)
  return samplesOf(0.2, (time) => {
    const down = swell(time, 0, 0.002, 0.03) * thud(time) * 1.6 * hard
    const slaps = swell(time, 0, 0.002, 0.018) * flat(120, 700) * 1.5 * hard
    const sucks = swell(time, 0.06, 0.03, 0.03) * wet(250, 900) * 0.5
    return down + slaps + sucks
  })
}
/** Too many of them, in no good order: that is what is wrong with it. */
const gallops = () => {
  const out = samplesOf(0.72, () => 0)
  const all = [
    [0.004, 1],
    [0.06, 0.8],
    [0.15, 0.95],
    [0.19, 0.6],
    [0.36, 1],
    [0.43, 0.75],
    [0.5, 0.9],
  ]
  all.forEach(([at, loud], i) => put(out, at, slap(10 + 3 * i, 1), loud))
  return pressed(out, 1.6)
}
const pads = () => {
  const out = samplesOf(0.62, () => 0)
  const all = [
    [0.004, 1],
    [0.13, 0.5],
    [0.33, 0.8],
  ]
  all.forEach(([at, loud], i) => put(out, at, slap(50 + 3 * i, 0.6), loud))
  return out
}
/** It draws itself together: a wet creak that goes up, out of no mouth. */
const creaks = () => {
  const [wet, air] = [band(71), band(72)]
  let turn = 0
  return samplesOf(0.42, (time) => {
    const share = time / 0.42
    turn += (70 + 150 * share ** 2 + 20 * Math.sin(time * 190)) / RATE
    // Stuck, and loose again, over and over
    const sticks = (1 - (turn % 1)) ** 4
    const all = smooth(share / 0.08) * smooth((1 - share) / 0.12)
    return (
      all *
      (sticks * wet(250, 1500) * 2.2 +
        0.5 * Math.sin(2 * Math.PI * turn) +
        share * air(500, 2200) * 0.6)
    )
  })
}
/** All of it comes down in lumps. */
const lumps = () => {
  const out = samplesOf(1.05, () => 0)
  const bursts = band(81)
  const deep = falling(210, 45, 0.05)
  const all = [
    [0.09, 0.9],
    [0.17, 0.8],
    [0.23, 0.55],
    [0.34, 0.65],
    [0.47, 0.35],
    [0.62, 0.25],
  ]
  all.forEach(([at, loud], i) => put(out, at, slap(90 + 3 * i, 1), loud))
  return pressed(
    out.map((each, i) => {
      const time = i / RATE
      const splits = swell(time, 0, 0.001, 0.05) * bursts(150, 1300) * 2
      return each + splits + swell(time, 0, 0.002, 0.09) * deep(time) * 1.4
    }),
    1.7,
  )
}

/* ---- Porcelain ---- */

/** A cup that is set down on its saucer */
const CUP = [
  [1830, 0.05, 1],
  [2910, 0.035, 0.7],
  [4370, 0.022, 0.5],
  [5900, 0.012, 0.3],
]
/** A step in shoes that are glazed too, and what rattles after it */
const clinks = () => {
  const out = samplesOf(0.6, () => 0)
  const all = [
    [0.004, 1],
    [0.035, 0.3],
    [0.31, 0.8],
    [0.35, 0.22],
  ]
  all.forEach(([at, loud], i) =>
    put(out, at, struck(CUP, 0.0004, 121 + i), loud),
  )
  return out
}
/** The arm clicks into place, and a cock is drawn: from then on one has half a second. */
const cocks = () => {
  const out = samplesOf(0.5, () => 0)
  const steel = [
    [2350, 0.012, 1],
    [3790, 0.009, 0.8],
    [6100, 0.005, 0.5],
  ]
  put(out, 0.003, struck(CUP, 0.0004, 141), 0.7)
  put(out, 0.12, struck(steel, 0.0003, 142), 1)
  put(out, 0.2, struck(steel, 0.0003, 143), 0.9)
  const rings = [
    [3140, 0.06, 0.35],
    [3170, 0.06, 0.35],
  ]
  put(out, 0.2, struck(rings, 0.02, 144))
  return out
}
/** Harder and higher than a pistol of the inn, and with a ring to it */
const bang = () => {
  const [crack, tail] = [band(151), band(152)]
  const thump = falling(420, 90, 0.018)
  const out = samplesOf(0.5, (time) => {
    const sharp = swell(time, 0, 0.0006, 0.012) * crack(1100, 9500) * 2.6
    const body = swell(time, 0, 0.001, 0.03) * thump(time)
    return sharp + body + swell(time, 0.006, 0.01, 0.1) * tail(300, 3200) * 0.7
  })
  put(out, 0.004, struck([[1240, 0.05, 0.4]], 0.001, 153))
  return pressed(out, 2.2)
}
/** A whole tea service, once */
const shatters = () => {
  const out = samplesOf(1.4, () => 0)
  const noise = createNoise(161)
  const splits = band(162)
  for (let i = 0; i < 46; i += 1) {
    const share = Math.abs(noise())
    const high = 0.75 + 0.9 * Math.abs(noise())
    const parts = CUP.map(([hertz, dies, loud]) => [
      ...[Math.min(9800, hertz * high), dies * (0.4 + 0.8 * share), loud],
    ])
    const loud = (1 - share) ** 1.5 * (0.35 + 0.65 * Math.abs(noise()))
    put(out, 0.002 + 0.95 * share ** 1.6, struck(parts, 0.0003, 170 + i), loud)
  }
  return pressed(
    out.map(
      (each, i) =>
        each + swell(i / RATE, 0, 0.0008, 0.03) * splits(1500, 9000) * 2.4,
    ),
    1.5,
  )
}

make("gallops", gallops(), 0.85)
make("pads", pads(), 0.7)
make("creaks", creaks(), 0.8)
make("lumps", lumps(), 0.88)
make("clinks", clinks(), 0.7)
make("cocks", cocks(), 0.8)
make("bang", bang(), 0.88)
make("shatters", shatters(), 0.85)
