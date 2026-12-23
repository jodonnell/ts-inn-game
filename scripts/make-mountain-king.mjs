/*
 * Makes the music of the first day: Grieg's "In the Hall of the Mountain King", which
 * gets funkier as the day gets more frantic:
 *
 *   node scripts/make-mountain-king.mjs
 *
 * It writes no recording but single notes, each different one once, and a score of when
 * they are played. So src/ui/music.ts can play it at any speed and as full as it likes:
 *
 * - assets/music/low.wav and high.wav: the notes, those with nothing high at half the rate
 * - assets/music/score.json: see `Score` in src/ui/score.ts
 */
/* global console */
import { writeFileSync } from "node:fs"
import { chordAt, createBand, SR, TAU, writeMono } from "./band.mjs"

/** The speed that held notes are measured at, in beats a minute */
const BPM = 102
const SWING = 0.17
const notesOf = {}
let playing = null
const band = createBand({
  ...{ bpm: BPM, swing: SWING, bars: 32 },
  onNote: (note) => void notesOf[playing].push(note),
})
const { S16, N, rnd, put, bass, piano, clav, rhodes, brass, kick, snare, hat } =
  band
const { pizz, bassoon } = band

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
const FORM = [CH_A, CH_A, CH_B, CH_A, CH_A, CH_B, CH_B, CH_A]
/** The tune over a phrase, from the E that it is on */
const tuneOf = (ch) =>
  ch === CH_B ? MIDDLE.map(([s, n, l]) => [s, n + 7, l]) : TUNE
const each = (play) => FORM.forEach((ch, i) => play(i * P, ch, i))
const bars = (play) =>
  each((o, ch) => {
    for (let b = 0; b < 4; b++) play(o + b * 16, b, ch)
  })
/** The bassoon goes up an octave now and then, for the loop to be less of the same. */
const isHigh = (i) => i === 3 || i === 6

/**
 * Every part, which plays all the way through: how full it is, is up to who plays it.
 * `from` and `to` are how frantic it is as the part begins to be heard, and as it is all
 * there. `adds` is how many decibels louder all of it gets with it, as an ear has it.
 */
const PARTS = {
  strings: {
    ...{ from: -1, to: 0 },
    play: () =>
      each((o, ch) => {
        oompah(o, ch, 0.7)
        tuneOf(ch).forEach(([s, n]) => pizz(o + s, 40 + n, 1.2, 0))
      }),
  },
  bassoon: {
    ...{ from: 0, to: 0.1, adds: 1.6 },
    play: () =>
      each((o, ch, i) =>
        tuneOf(ch).forEach(([s, n, l]) =>
          bassoon(o + s, (isHigh(i) ? 52 : 40) + n, l),
        ),
      ),
  },
  pads: {
    ...{ from: 0.05, to: 0.2, adds: 0.9 },
    play: () => each((o, ch) => pads(o, ch)),
  },
  piano: {
    ...{ from: 0.12, to: 0.28, adds: 2 },
    play: () => each((o, ch) => lead(o, tuneOf(ch), 64)),
  },
  hats: {
    ...{ from: 0.15, to: 0.32, adds: 0.35 },
    play: () =>
      bars((s, b) => {
        for (let i = 0; i < 16; i++)
          hat(s + i, [1, 0.4, 0.75, 0.45][i % 4], i === 14 && b % 2 === 1)
      }),
  },
  bass: {
    ...{ from: 0.2, to: 0.4, adds: 1.4 },
    play: () => each((o, ch) => groove(o, ch)),
  },
  kick: {
    ...{ from: 0.25, to: 0.38, adds: 1 },
    play: () =>
      bars((s, b) => {
        for (const k of b % 2 ? [0, 3, 10] : [0, 7, 10])
          kick(s + k, k ? 0.8 : 1)
      }),
  },
  snare: {
    ...{ from: 0.33, to: 0.55, adds: 0.8 },
    play: () =>
      bars((s, b) => {
        for (const k of [4, 12]) snare(s + k)
        for (const k of [7, 9, 15]) snare(s + k, 0.16)
        if (b === 3)
          [10, 11, 13, 14].forEach((k, i) => snare(s + k, 0.3 + i * 0.1))
      }),
  },
  octave: {
    ...{ from: 0.45, to: 0.62, adds: 0.6 },
    play: () => each((o, ch) => lead(o, tuneOf(ch), 76)),
  },
  clav: {
    ...{ from: 0.52, to: 0.72, adds: 1 },
    play: () => each((o, ch) => comp(o, ch)),
  },
  brass: {
    ...{ from: 0.65, to: 0.85, adds: 1 },
    play: () => each(stabs),
  },
  madness: {
    ...{ from: 0.8, to: 1, adds: 1.8 },
    play: () => each(madness),
  },
}

function madness(o, ch) {
  const up = ch === CH_B
  // The tune again, pushed ahead of the beat and far too high
  const tune = up
    ? MIDDLE.map(([s, n, l], k) => [k % 3 === 2 && s ? s - 1 : s, n, l])
    : FUNKY
  lead(o, tune, up ? 83 : 76, 1.2)
  tune.forEach(([s, n, l], k) => {
    brass(o + s, [(up ? 59 : 64) + n], l, 1.1)
    if (k % 2) clav(o + s + 1, [(up ? 71 : 76) + n], 1, 1.1)
  })
  const cowbell = (t) =>
    (Math.sign(Math.sin(TAU * 540 * t)) + Math.sign(Math.sin(TAU * 810 * t))) *
    Math.exp(-t / 0.035)
  for (let b = 0; b < 32; b++)
    put(o + b * 2, 0.12, b % 4 ? 0.07 : 0.12, 0.35, 0.1, cowbell)
  const crash = (t) => rnd() * Math.exp(-t / 0.4)
  put(o, 1.5, 0.16, -0.2, 0.3, crash)
  // A siren into the next phrase, and a roll
  let phase = 0
  const secs = 8 * S16
  const siren = (t) => {
    const hertz = 330 * 4 ** (t / secs) + 25 * Math.sin(50 * t)
    phase += (TAU * hertz) / SR
    return (Math.sin(phase) + 0.3 * Math.sin(3 * phase)) * Math.min(1, t * 3)
  }
  put(o + 56, secs, 0.07, 0, 0.5, siren)
  for (let k = 0; k < 8; k++) snare(o + 56 + k, 0.2 + k * 0.06)
}

/**
 * At a sudden jump all stop for a roll of two beats, and then the band comes in at once.
 * Each is as loud as in the part it is named by.
 */
const ENTRANCE_STEPS = 8
const ENTRANCE = {
  snare() {
    for (let s = 0; s < ENTRANCE_STEPS; s++) snare(s, 0.35 + s * 0.13)
    snare(ENTRANCE_STEPS, 1.2)
  },
  kick() {
    for (const s of [0, 4, 6, 7, ENTRANCE_STEPS]) kick(s)
  },
  brass() {
    brass(ENTRANCE_STEPS, [52, 59, 64, 67, 71], 3, 1.5)
  },
  madness() {
    put(ENTRANCE_STEPS, 1.5, 0.3, 0, 0.3, (t) => rnd() * Math.exp(-t / 0.4))
  },
}

/** How loud something is to an ear: ITU-R BS.1770 */
const loudness = (samples) => {
  let [a1, a2, b1, b2, sum] = [0, 0, 0, 0, 0]
  for (const x of samples) {
    const w = x + 1.69065929318241 * a1 - 0.73248077421585 * a2
    const y =
      1.53512485958697 * w - 2.69169618940638 * a1 + 1.19839281085285 * a2
    ;[a2, a1] = [a1, w]
    const u = y + 1.99004745483398 * b1 - 0.99007225036621 * b2
    const z = u - 2 * b1 + b2
    ;[b2, b1] = [b1, u]
    sum += z * z
  }
  return sum / samples.length
}

/** Those that are made of noise differ each time: this many of each are enough. */
const VARIANTS = 3
/** Notes that are the same for this long, in seconds, are the same but for their end. */
const ALIKE = 0.05
const isNoisy = (f) => /rnd/.test(f.toString())
/** Held for as long as the score says. Others are struck, and just ring. */
const isHeld = (f) => /gate|phase/.test(f.toString())
/** Those with nothing above 10 kHz */
const isLow = (f) => !isNoisy(f) && !/sign/.test(f.toString())

const sounds = []
const ids = new Map()
const soundOf = ({ secs, f }) => {
  const n = Math.round(secs * SR)
  const source = f.toString()
  if (isNoisy(f)) {
    const seen = ids.get(source + n) ?? { ids: [], next: 0 }
    ids.set(source + n, seen)
    if (seen.ids.length === VARIANTS) return seen.ids[seen.next++ % VARIANTS]
    seen.ids.push(sounds.length)
  }
  const x = Float64Array.from({ length: n }, (_, i) => f(i / SR))
  const start = x.subarray(0, Math.round(ALIKE * SR))
  const key = source + start.map((v) => Math.round(v * 1e4)).join()
  const known = isNoisy(f) ? undefined : ids.get(key)
  if (known !== undefined) {
    // The longest is kept, as the others are the same, ended sooner.
    if (n > sounds[known].x.length) sounds[known].x = x
    return known
  }
  if (!isNoisy(f)) ids.set(key, sounds.length)
  return sounds.push({ x, held: isHeld(f), low: isLow(f) }) - 1
}

const names = Object.keys(PARTS)
for (const name of names) {
  playing = name
  notesOf[name] = []
  PARTS[name].play()
}
const playedIn = (name) => `entrance ${name}`
for (const [name, play] of Object.entries(ENTRANCE)) {
  playing = playedIn(name)
  notesOf[playing] = []
  play()
}
const swung = (s) => s + (Math.floor(s) % 2 ? SWING : 0)
const scored = names.map((name) =>
  notesOf[name].map((note) => ({ ...note, sound: soundOf(note) })),
)
const rolled = Object.fromEntries(
  Object.keys(ENTRANCE).map((name) => [
    name,
    notesOf[playedIn(name)].map((note) => ({ ...note, sound: soundOf(note) })),
  ]),
)
const mix = new Float64Array(N)
let total = 0
const trims = names.map((name, part) => {
  const x = new Float64Array(N)
  for (const { step, secs, gain, sound } of scored[part]) {
    const from = Math.round(swung(step) * S16 * SR)
    const { x: note, held } = sounds[sound]
    const n = held ? Math.min(note.length, Math.round(secs * SR)) : note.length
    for (let i = 0; i < n; i++) x[(from + i) % N] += note[i] * gain
  }
  const { adds } = PARTS[name]
  const next = adds === undefined ? loudness(x) : total * 10 ** (adds / 10)
  const trim = Math.sqrt((next - total) / loudness(x))
  total = next
  for (let i = 0; i < N; i++) mix[i] += x[i] * trim
  console.log(name, "x", trim.toFixed(2))
  return trim
})
const peak = mix.reduce((most, v) => Math.max(most, Math.abs(v)), 0)

/** Lets through what is below 10 kHz, for half the rate. */
const SOFTEN = Array.from({ length: 47 }, (_, i) => {
  const x = i - 23
  const sinc = x ? Math.sin(Math.PI * x * 0.45) / (Math.PI * x) : 0.45
  return sinc * (0.5 + 0.5 * Math.cos((Math.PI * x) / 24))
})
const halved = (x) =>
  Float64Array.from({ length: Math.ceil(x.length / 2) }, (_, i) =>
    SOFTEN.reduce((sum, c, j) => sum + c * (x[2 * i + j - 23] ?? 0), 0),
  )
const FADE = 0.004
const GAP = 0.01
const files = { low: { rate: SR / 2, x: [] }, high: { rate: SR, x: [] } }
const kept = sounds.map(({ x, held, low }) => {
  const file = low ? "low" : "high"
  const { rate, x: all } = files[file]
  const samples = low ? halved(x) : x
  const most = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
  let end = samples.length
  while (Math.abs(samples[end - 1]) < most * 0.003) end -= 1
  const start = all.length / rate
  for (let i = 0; i < end; i++)
    all.push((samples[i] / most) * Math.min(1, (end - i) / (FADE * rate)))
  for (let i = 0; i < GAP * rate; i++) all.push(0)
  return { file, start, seconds: end / rate, held, most }
})
const folder = new URL("../assets/music/", import.meta.url)
for (const [name, { rate, x }] of Object.entries(files))
  writeMono(new URL(`${name}.wav`, folder), x, rate)

const entrance = Object.keys(ENTRANCE).flatMap((name) =>
  rolled[name].map((note) => ({ ...note, trim: trims[names.indexOf(name)] })),
)

const round = (value, digits) => Number(value.toFixed(digits))
/** In the order they come in, as `Note` in src/ui/score.ts */
const written = (notes, at = swung) =>
  notes
    .map(({ step, secs, gain, pan, send, sound, trim }) => [
      ...[round(at(step), 3), sound],
      round((gain * trim * kept[sound].most * 0.95) / peak, 5),
      ...[round(secs, 3), pan && round(pan, 2), send],
    ])
    .sort(([one], [other]) => one - other)
const score = {
  ...{ bpm: BPM, steps: FORM.length * P },
  sounds: kept.map(({ file, start, seconds, held }) => [
    ...[file, round(start, 5), round(seconds, 4), held ? 1 : 0],
  ]),
  parts: names.map((name, part) => ({
    ...{ name, from: PARTS[name].from, to: PARTS[name].to },
    notes: written(
      scored[part].map((note) => ({ ...note, trim: trims[part] })),
    ),
  })),
}
const lines = (rows) => rows.map((row) => JSON.stringify(row)).join(",\n")
writeFileSync(
  new URL("score.json", folder),
  `{"bpm":${score.bpm},"steps":${score.steps},"sounds":[\n${lines(score.sounds)}\n],"parts":[\n${score.parts
    .map(
      ({ notes, ...part }) =>
        `${JSON.stringify(part).slice(0, -1)},"notes":[\n${lines(notes)}\n]}`,
    )
    .join(
      ",\n",
    )}\n],"entrance":{"steps":${ENTRANCE_STEPS},"notes":[\n${lines(written(entrance, (s) => s))}\n]}}\n`,
)
console.log({ sounds: sounds.length, notes: scored.flat().length })
