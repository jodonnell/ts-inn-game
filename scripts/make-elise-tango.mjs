/*
 * Makes "Für Elise" as a creaky tango, played on what is lying about in an old inn: a
 * clock, a music box, an accordion, a carpenter's saw and the bell on the desk.
 *
 *   node scripts/make-elise-tango.mjs elise.wav
 *
 * The game doesn't play it yet, so it is written only where it is asked for: a loop of
 * 77 seconds, the same every time.
 */
/* global console, process */
import {
  chordAt,
  createBand,
  gate,
  hz,
  saw,
  SR,
  svf,
  TAU,
  writeStereo,
} from "./band.mjs"

const [file] = process.argv.slice(2)
if (!file) {
  console.error(
    "Say which file to write: node scripts/make-elise-tango.mjs elise.wav",
  )
  process.exit(1)
}

// The time sways, as whoever plays has had a few.
const band = createBand({
  bpm: 112,
  bars: 36,
  sway: (s) => 0.035 * (1 - Math.cos((TAU * s) / 64)),
})
const { S16, N, rnd, put, pizz, piano, kick, stem } = band
/** Steps in a phrase of four bars */
const P = 64

function musicBox(s, m, g = 1) {
  const f = hz(m)
  put(
    s,
    1.6,
    0.13 * g,
    0.3,
    0.5,
    (t) =>
      (Math.sin(TAU * f * t) * Math.exp(-t / 0.5) +
        0.45 * Math.sin(TAU * f * 2.98 * t) * Math.exp(-t / 0.16) +
        0.2 * Math.sin(TAU * f * 6.2 * t) * Math.exp(-t / 0.05)) *
      Math.min(1, t / 0.001),
  )
}
function accordion(s, notes, steps, g = 1, pan = -0.3, bite = 0.02) {
  const len = steps * S16 * 0.85
  for (const m of notes) {
    const f = hz(m),
      low = svf(() => 2600, 0.8)
    put(s, len + 0.15, 0.06 * g, pan, 0.3, (t) => {
      const p = TAU * f * t
      return (
        low(saw(p) + saw(p * 1.0055 + 1) + 0.5 * saw(p * 0.5 + 2), t).lp *
        Math.min(1, t / bite) *
        gate(t, len, 0.05) *
        (1 + 0.06 * Math.sin(TAU * 6 * t))
      )
    })
  }
}
// A carpenter's saw and a bow: one line that slides from note to note
function bowedSaw(o, tune, g = 1, up = 0) {
  const end = Math.max(...tune.map(([s, , l]) => s + l)),
    secs = end * S16
  let m = tune[0][1] - 3,
    phase = 0,
    loud = 0
  put(o, secs + 0.5, 0.17 * g, 0.1, 0.8, (t) => {
    const step = t / S16,
      now = tune.filter(([s]) => s <= step).at(-1) ?? tune[0]
    m += (now[1] + up - m) * (1 - Math.exp(-1 / (SR * 0.035)))
    loud +=
      ((step < now[0] + now[2] ? 1 : 0.15) - loud) *
      (1 - Math.exp(-1 / (SR * 0.06)))
    phase += (TAU * hz(m + 0.35 * Math.sin(TAU * 5.6 * t))) / SR
    return (
      (Math.sin(phase) +
        0.12 * Math.sin(2 * phase) +
        0.05 * Math.sin(3 * phase)) *
      loud *
      (t > secs ? Math.exp(-(t - secs) / 0.12) : 1)
    )
  })
}
function clock(s, tock, g = 1) {
  const f = tock ? 1500 : 2100,
    a = svf(() => f, 9)
  put(
    s,
    0.09,
    0.5 * g,
    tock ? 0.55 : 0.4,
    0.25,
    (t) => a(rnd() * Math.exp(-t / 0.004), t).bp * Math.exp(-t / 0.03),
  )
}
function knock(s, g = 1) {
  put(
    s,
    0.2,
    0.5 * g,
    -0.45,
    0.25,
    (t) =>
      (Math.sin(TAU * 172 * t) + 0.6 * Math.sin(TAU * 291 * t)) *
        Math.exp(-t / 0.035) +
      rnd() * 0.25 * Math.exp(-t / 0.004),
  )
}
// The bell on the desk, which is an E
function bell(s, g = 1) {
  const f = hz(100)
  put(
    s,
    2.2,
    0.13 * g,
    0.5,
    0.5,
    (t) =>
      Math.sin(TAU * f * t) * Math.exp(-t / 0.6) +
      0.5 * Math.sin(TAU * f * 2.71 * t) * Math.exp(-t / 0.2) +
      0.3 * Math.sin(TAU * f * 1.004 * t) * Math.exp(-t / 0.8),
  )
}
// A door that sticks and slips, faster and faster
function creak(s, steps, g = 1) {
  const secs = steps * S16,
    a = svf((t) => 650 + (500 * t) / secs, 7),
    b = svf((t) => 1500 + (700 * t) / secs, 9)
  let phase = 0
  put(s, secs, 0.55 * g, -0.6, 0.5, (t) => {
    const share = t / secs
    phase += (28 + 95 * share ** 1.6 + 6 * Math.sin(t * 23)) / SR
    const slip = phase >= 1 ? ((phase -= 1), 6) : 0
    return (
      (a(slip, t).bp + 0.7 * b(slip, t).bp) * Math.sin(Math.PI * share) ** 0.7
    )
  })
}

const Am = [57, 60, 64],
  E7 = [56, 59, 62],
  C = [55, 60, 64],
  G7 = [55, 59, 65],
  Dm = [57, 62, 65]
// Chords as [step, voicing, bass note]
const CH_A = [
  [0, E7, 40],
  [16, Am, 45],
  [32, E7, 40],
  [48, Am, 45],
]
const CH_B = [
  [0, C, 36],
  [16, G7, 43],
  [32, Am, 45],
  [48, E7, 40],
]
const CH_C = [
  [0, Dm, 38],
  [16, Am, 45],
  [32, E7, 40],
  [48, Am, 45],
  [56, E7, 40],
]
// The tune, as [step, note, length]
const HEAD = [
  [0, 76, 2],
  [2, 75, 2],
  [4, 76, 2],
  [6, 75, 2],
  [8, 76, 2],
  [10, 71, 2],
  [12, 74, 2],
  [14, 72, 2],
  [16, 69, 6],
  [22, 60, 2],
  [24, 64, 2],
  [26, 69, 4],
]
const ASKS = [
  ...HEAD,
  [32, 71, 6],
  [38, 64, 2],
  [40, 68, 2],
  [42, 71, 4],
  [48, 72, 6],
  [54, 64, 4],
]
const TELLS = [
  ...HEAD,
  [32, 71, 6],
  [38, 64, 2],
  [40, 72, 2],
  [42, 71, 4],
  [48, 69, 12],
]
const MIDDLE = [
  [0, 76, 6],
  [6, 67, 2],
  [8, 77, 2],
  [10, 76, 4],
  [16, 74, 6],
  [22, 65, 2],
  [24, 76, 2],
  [26, 74, 4],
  [32, 72, 6],
  [38, 64, 2],
  [40, 74, 2],
  [42, 72, 4],
  [48, 71, 4],
  [52, 64, 2],
  [54, 76, 2],
  [56, 76, 2],
  [58, 88, 4],
]
// Ours, not Beethoven's: the first three notes, lower each time, and a run up again
const BREAK = [
  [0, 77, 2],
  [2, 76, 2],
  [4, 77, 3],
  [16, 76, 2],
  [18, 75, 2],
  [20, 76, 3],
  [32, 74, 2],
  [34, 73, 2],
  [36, 74, 3],
  [48, 72, 2],
  [50, 71, 2],
  [52, 72, 3],
  [56, 64, 1],
  [57, 66, 1],
  [58, 68, 1],
  [59, 69, 1],
  [60, 71, 1],
  [61, 72, 1],
  [62, 74, 1],
  [63, 75, 1],
]

const ticks = (o, g = 1) => {
  for (let b = 0; b < 16; b++) clock(o + b * 4, b % 2, g)
}
function tango(o, ch, g = 1) {
  for (let b = 0; b < 4; b++) {
    const s = o + b * 16,
      r = chordAt(ch, b * 16)[2]
    for (const [k, n, v] of [
      [0, 0, 1.3],
      [6, 7, 0.8],
      [8, 12, 1],
      [12, 7, 0.9],
    ]) {
      pizz(s + k, r + n, 1.25 * v * g, 0)
      knock(s + k, 0.4 * v * g)
    }
    kick(s, 0.4 * g)
    for (let q = 0; q < 4; q++)
      accordion(
        s + q * 4,
        chordAt(ch, b * 16 + q * 4)[1],
        1.6,
        (q ? 0.5 : 0.75) * g,
      )
    // Dragged into the next bar
    for (const j of [0, 1, 2])
      pizz(
        s + 14.5 + j * 0.5,
        chordAt(ch, (b * 16 + 16) % 64)[2] - 3 + j,
        0.5 * g,
        0,
      )
  }
}
const box = (o, tune, g, up = 12) =>
  tune.forEach(([s, m]) => musicBox(o + s, m + up, g))
const squeeze = (o, tune, g, up = 0) =>
  tune.forEach(([s, m, l]) =>
    accordion(o + s, [m + up], l, 3.2 * g, 0.15, 0.015),
  )
const keys = (o, tune, g, up = 0) =>
  tune.forEach(([s, m, l]) => piano(o + s, m + up, l, g, 0.2))

function play() {
  // Nobody is about: a clock, and a music box somewhere
  ticks(0, 1.2)
  box(0, ASKS, 1)
  creak(56, 7)
  ticks(P)
  box(P, TELLS, 1)
  tango(P, CH_A, 0.65)
  bell(P + 60)
  tango(2 * P, CH_A)
  squeeze(2 * P, ASKS, 1)
  ticks(2 * P, 0.6)
  tango(3 * P, CH_A)
  squeeze(3 * P, TELLS, 1)
  keys(3 * P, TELLS, 0.7, -12)
  bell(3 * P + 60)
  bell(3 * P + 62, 0.7)
  tango(4 * P, CH_B)
  bowedSaw(4 * P, MIDDLE, 1)
  box(
    4 * P,
    MIDDLE.filter((_, i) => i % 4 > 1),
    0.5,
  )
  tango(5 * P, CH_A)
  bowedSaw(5 * P, TELLS, 1)
  keys(5 * P, TELLS, 0.6, -12)
  creak(5 * P + 54, 9)
  // Stops, with the bell answering
  CH_C.forEach(([s, v, r]) => {
    accordion(6 * P + s, v, 1.5, 1.5)
    pizz(6 * P + s, r, 1.5, 0)
    knock(6 * P + s, 0.9)
    kick(6 * P + s, 0.5)
  })
  keys(6 * P, BREAK, 1.3)
  keys(6 * P, BREAK, 0.8, -12)
  ticks(6 * P, 0.9)
  for (const s of [8, 24, 26, 40, 41.5, 43]) bell(6 * P + s)
  // Everybody, as if nobody had to sleep
  tango(7 * P, CH_A, 1.15)
  squeeze(7 * P, TELLS, 1.05)
  keys(7 * P, TELLS, 1)
  box(7 * P, TELLS, 0.6)
  bowedSaw(7 * P, TELLS, 0.6, 12)
  bell(7 * P + 60)
  bell(7 * P + 62)
  // And off to bed: the clock, the box running down, the door
  ticks(8 * P, 1.1)
  box(8 * P, TELLS.slice(0, 16), 0.8)
  pizz(8 * P + 48, 45, 1, 0)
  creak(8 * P + 50, 10, 0.9)
}

const x = stem(play)
let peak = 0
for (const c of x) for (const v of c) peak = Math.max(peak, Math.abs(v))
writeStereo(file, x, 0.85 / peak)
console.log(`${file}: ${(N / SR).toFixed(0)} seconds`)
