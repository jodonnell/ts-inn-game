/*
 * Makes a funk loop of Grieg's "In the Hall of the Mountain King", in layers:
 *
 *   node scripts/make-mountain-king.mjs <folder>
 *
 * It writes base.wav, the classical part, and funk.wav, chill.wav and disco.wav, of
 * which one at a time goes on top. All are of one length, tempo and harmony, and
 * loop without a seam, so that they can play at once and be faded in and out.
 * fill.wav is for the half bar before such a change, and rings on after it. They
 * are not in the game yet.
 */
/* global console, process */
import { chordAt, createBand, SR, writeStereo } from "./band.mjs"

const SETTING = { bpm: 102, swing: 0.17 }
const band = createBand({ ...SETTING, bars: 32 })
const {
  N,
  bass,
  piano,
  clav,
  rhodes,
  brass,
  kick,
  snare,
  hat,
  pizz,
  bassoon,
  drums,
  stem,
} = band

// [step in 16ths, semitones over the root, length]
const TUNE = [
  [0, 0, 2],
  [2, 2, 2],
  [4, 3, 2],
  [6, 5, 2],
  [8, 7, 2],
  [10, 3, 2],
  [12, 7, 4],
  [16, 6, 2],
  [18, 2, 2],
  [20, 6, 4],
  [24, 5, 2],
  [26, 1, 2],
  [28, 5, 4],
  [32, 0, 2],
  [34, 2, 2],
  [36, 3, 2],
  [38, 5, 2],
  [40, 7, 2],
  [42, 3, 2],
  [44, 7, 2],
  [46, 12, 2],
  [48, 10, 2],
  [50, 7, 2],
  [52, 3, 2],
  [54, 7, 2],
  [56, 10, 6],
]
// The same, with some notes pushed ahead of the beat
const FUNKY = [
  [0, 0, 1],
  [2, 2, 1],
  [3, 3, 2],
  [6, 5, 1],
  [7, 7, 2],
  [10, 3, 1],
  [11, 7, 4],
  [16, 6, 1],
  [18, 2, 1],
  [19, 6, 3],
  [24, 5, 1],
  [26, 1, 1],
  [27, 5, 3],
  [32, 0, 1],
  [34, 2, 1],
  [35, 3, 2],
  [38, 5, 1],
  [39, 7, 2],
  [42, 3, 1],
  [43, 7, 2],
  [46, 12, 2],
  [48, 10, 2],
  [51, 7, 1],
  [52, 3, 1],
  [54, 7, 1],
  [55, 10, 5],
]
const HALF = [
  [0, 0, 2],
  [2, 2, 2],
  [4, 4, 2],
  [6, 5, 2],
  [8, 7, 2],
  [10, 4, 2],
  [12, 7, 4],
  [16, 8, 2],
  [18, 4, 2],
  [20, 8, 4],
  [24, 7, 2],
  [26, 4, 2],
  [28, 7, 4],
]
const MIDDLE = [...HALF, ...HALF.map(([s, n, l]) => [s + 32, n, l])]
const E1 = 28
const Em9 = [62, 66, 67, 71],
  Fs7 = [61, 64, 66, 70],
  F7 = [60, 63, 65, 69],
  G6 = [62, 64, 67, 71],
  B7 = [63, 66, 69, 74],
  Baug = [63, 67, 69, 75]
// Chords as [step, voicing, bass root]
const CH_A = [
  [0, Em9, 28],
  [16, Fs7, 30],
  [24, F7, 29],
  [32, Em9, 28],
  [48, G6, 31],
  [56, B7, 35],
]
const CH_B = [
  [0, B7, 35],
  [16, Baug, 35],
  [24, B7, 35],
  [32, B7, 35],
  [48, Baug, 35],
  [56, B7, 35],
]

function groove(o, ch) {
  for (let b = 0; b < 8; b++) {
    const r = chordAt(ch, b * 8)[2],
      s = o + b * 8
    const lick =
      b % 2
        ? [
            [0, 0, 1],
            [2, 12, 1],
            [3, 10, 1],
            [5, 7, 1],
            [6, 10, 2],
          ]
        : [
            [0, 0, 3],
            [3, 12, 1],
            [6, 0, 1],
            [7, 0, 1],
          ]
    for (const [k, n, l] of lick) bass(s + k, r + n, l, k ? 0.8 : 1)
  }
}
function comp(o, ch, g = 1) {
  for (let b = 0; b < 4; b++)
    for (const [k, l, v] of [
      [2, 1, 1],
      [3, 1, 0.5],
      [6, 1, 0.9],
      [9, 1, 0.6],
      [11, 1, 1],
      [14, 1, 0.8],
    ]) {
      clav(o + b * 16 + k, chordAt(ch, b * 16 + k)[1].slice(0, 3), l, v * g)
    }
}
const pads = (o, ch, g = 1) =>
  ch.forEach(([s, v], i) =>
    rhodes(o + s, v, ((ch[i + 1]?.[0] ?? 64) - s) * 0.85, g),
  )
const lead = (o, tune, root, g = 1, oct = false) =>
  tune.forEach(([s, n, l]) => {
    piano(o + s, root + n, l, g)
    if (oct) piano(o + s, root + n + 12, l, g * 0.55, 0.1)
  })
const stabs = (o, ch) => {
  for (const s of [14, 30, 46, 59, 62])
    brass(
      o + s,
      chordAt(ch, Math.min(63, s + 2))[1].map((n) => n + 0),
      s === 59 ? 1 : 2,
    )
}

/** Steps in a phrase of four bars */
const P = 64
const PLAIN = new Map([
  [Em9, [59, 64, 67]],
  [Fs7, [58, 61, 66]],
  [F7, [57, 60, 65]],
  [G6, [59, 62, 67]],
  [B7, [59, 63, 66]],
  [Baug, [59, 63, 67]],
])
function oompah(o, ch, g = 1) {
  for (let b = 0; b < 16; b++) {
    const [, v, r] = chordAt(ch, b * 4)
    if (b % 2 === 0) pizz(o + b * 4, r + 12, 1.2 * g, 0)
    else for (const m of PLAIN.get(v)) pizz(o + b * 4, m, 0.6 * g)
  }
}
const FORM = [CH_A, CH_A, CH_A, CH_B, CH_A, CH_A, CH_B, CH_A]
const low = (o, g, oct = 40) =>
  TUNE.forEach(([s, n, l]) => {
    bassoon(o + s, oct + n, l, g)
    pizz(o + s, oct + n, g, 0)
  })
function base() {
  FORM.forEach((ch, i) =>
    oompah(i * P, ch, [0.6, 0.7, 0.85, 0.9, 1, 0.7, 1, 1.1][i]),
  )
  low(0, 1.2)
  lead(P, TUNE, 64, 1.1)
  lead(2 * P, TUNE, 64, 1.1, true)
  low(2 * P, 0.6)
  lead(3 * P, MIDDLE, 71, 1.15)
  lead(4 * P, TUNE, 64, 1.2, true)
  low(4 * P, 0.8)
  low(5 * P, 1.2, 52)
  lead(6 * P, MIDDLE, 71, 1.15, true)
  lead(7 * P, TUNE, 64, 1.25, true)
  low(7 * P, 1.1)
}
// ---- What can be laid over it
function funk() {
  FORM.forEach((ch, i) => {
    const o = i * P,
      thin = i === 0 || i === 5
    drums(o, { light: thin, fill: [1, 3, 6, 7].includes(i) })
    if (i) groove(o, ch)
    if (!thin) comp(o, ch, i === 1 ? 0.7 : 1)
    if (i > 1) pads(o, ch, i === 5 ? 1.3 : 0.7)
    if ([3, 4, 6, 7].includes(i)) stabs(o, ch)
  })
}
function chill() {
  FORM.forEach((ch, i) => {
    const o = i * P
    pads(o, ch, 1.35)
    if (!i) return
    for (let b = 0; b < 4; b++) {
      const s = o + b * 16
      kick(s, 0.75)
      kick(s + 10, 0.5)
      if (b % 2) kick(s + 7, 0.4)
      snare(s + 8, 0.42)
      snare(s + 15, 0.08)
      for (let k = 0; k < 16; k += 2) hat(s + k, k % 4 ? 0.5 : 0.3)
      hat(s + 13, 0.25)
      for (const [k, n, l] of [
        [0, 0, 5],
        [7, 0, 1],
        [8, 0, 4],
        [13, 7, 1],
        [14, 10, 1],
      ])
        bass(s + k, chordAt(ch, b * 16 + k)[2] + n, l, k % 8 ? 0.45 : 0.62)
    }
  })
}
function disco() {
  FORM.forEach((ch, i) => {
    const o = i * P,
      thin = i === 5
    for (let b = 0; b < 16; b++) {
      const s = o + b * 4,
        r = chordAt(ch, b * 4)[2]
      kick(s, i ? 0.9 : 0.6)
      hat(s + 2, i ? 1 : 0.5, true)
      if (!i) continue
      hat(s, 0.5)
      hat(s + 1, 0.35)
      hat(s + 3, 0.45)
      if (b % 2 && !thin) snare(s, 0.85)
      bass(s, r, 2, 0.8)
      bass(s + 2, r + 12, 1, 0.85)
      if (b % 4 === 3) bass(s + 3, r + 10, 1, 0.7)
      if (!thin)
        for (const k of [2, 3])
          clav(
            s + k,
            chordAt(ch, b * 4 + k)[1].slice(1),
            1,
            k === 2 ? 0.8 : 0.45,
          )
    }
    if (i > 1) pads(o, ch, 0.8)
    if ([3, 4, 6, 7].includes(i))
      for (const s of [0, 3, 6, 32, 35, 38])
        brass(o + s, chordAt(ch, s)[1], 1.5, 0.9)
    if ([1, 3, 6, 7].includes(i))
      [60, 61, 62, 63].forEach((k, j) => snare(o + k, 0.4 + j * 0.13))
  })
}

const all = {
  base: stem(base, false),
  funk: stem(funk),
  chill: stem(chill),
  disco: stem(disco),
}
let peak = 0
for (const k of ["funk", "chill", "disco"])
  for (const c of [0, 1])
    for (let i = 0; i < N; i++)
      peak = Math.max(peak, Math.abs(all.base[c][i] + all[k][c][i]))

// Two bars, of which the first half bar is left out again
const short = createBand({ ...SETTING, bars: 2 })
const HALF_BAR = Math.round(8 * short.S16 * SR)
all.fill = short
  .stem(() => {
    ;[8, 10, 11, 12, 13, 14, 15].forEach((s, i) =>
      short.snare(s, 0.4 + i * 0.09),
    )
    for (const s of [8, 12, 14, 16]) short.kick(s, 0.7)
    short.put(16, 1.3, 0.16, 0.1, 0.3, (t) => short.rnd() * Math.exp(-t / 0.35))
  })
  .map((side) => side.slice(HALF_BAR))

const folder = process.argv[2]
if (!folder) throw new Error("Which folder should they go to?")
for (const [name, x] of Object.entries(all)) {
  writeStereo(`${folder}/${name}.wav`, x, 0.89 / peak)
  console.log(`${folder}/${name}.wav`)
}
