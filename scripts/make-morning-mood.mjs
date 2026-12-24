/*
 * Makes the music of the morning after the first day: Grieg's "Morning Mood", hungover,
 * with the snores of children for drums, until the sun is up and they are out of the door:
 *
 *   node scripts/make-morning-mood.mjs
 *
 * It needs ffmpeg with LAME, as a recording is ten times as big otherwise: FFMPEG says
 * where it is, if it isn't in the PATH. It writes to assets/music:
 *
 * - asleep.mp3, groove.mp3 and awake.mp3: one after the other they are the whole piece, and
 *   the groove can go round for as long as the children sleep. What still rings at the end of
 *   the first two is in them too, for the next to begin over it.
 * - morning.json: how many seconds after each of them the next one begins
 * - snores.json: when in each piece who snores does, the notes come at which the
 *   children stir, and those of the tune and the drums at which they twitch in their
 *   sleep, for them to be seen to: see src/render/morningScore.ts
 *
 * The last one ends at its last beat, where a door slams instead of the chord.
 */
/* global console, process, Buffer */
import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { createBand, gate, hz, saw, SR, svf, TAU } from "./band.mjs"
import { createNoise, smooth as ease } from "./wav.mjs"

/** An eighth note is a step here, in seconds, and so many of them are in a bar. */
const EIGHTH = 0.46
const BAR = 6

/* The snores: a loose palate flaps in the air going in, catches, and the breath blows out. */

const formant = () => {
  let a = 0,
    b = 0
  return (x, hertz, q) => {
    const g = Math.tan((Math.PI * hertz) / SR),
      k = 1 / q
    const h = (x - (k + g) * a - b) / (1 + g * (g + k)),
      bp = g * h + a,
      lp = g * bp + b
    a = g * h + bp
    b = g * bp + lp
    return bp * k
  }
}

/** `flaps` a second as it begins and ends; `mouth` is [hertz, q, size]. */
const SLEEPERS = {
  // The whistler's bigger sibling: deeper, and blows instead of whistling
  snuffler: {
    seed: 58,
    flaps: [31, 43],
    ring: 0.0045,
    mouth: [
      [500, 3, 0.9],
      [1220, 4, 0.8],
      [2450, 3, 0.4],
    ],
    air: 0.24,
    shoo: 0.5,
    whistle: 0,
  },
  // "Honk... shooo", as in cartoons
  honk: {
    seed: 21,
    flaps: [46, 62],
    ring: 0.006,
    mouth: [
      [380, 4, 1],
      [880, 5, 0.8],
      [1700, 4, 0.4],
      [2900, 2, 0.2],
    ],
    air: 0.08,
    shoo: 0.95,
    whistle: 0,
  },
  // A small snuffle, and a whistle through the nose
  whistler: {
    seed: 33,
    flaps: [34, 48],
    ring: 0.004,
    mouth: [
      [620, 3, 0.8],
      [1500, 4, 0.8],
      [2800, 3, 0.4],
    ],
    air: 0.22,
    shoo: 0.16,
    whistle: 0.3,
  },
}
const LASTS = 2.3
const IN = 1.12,
  OUT = 1.3
const snore = ({ seed, flaps, ring, mouth, air, shoo, whistle }) => {
  const r = createNoise(seed),
    n = Math.round(LASTS * SR)
  const bands = mouth.map(formant),
    [s1, s2] = [formant(), formant()]
  const inn = new Float64Array(n),
    out = new Float64Array(n)
  let next = 0.05,
    since = 9,
    size = 1,
    count = 0,
    phase = 0
  for (let i = 0; i < n; i++) {
    const t = i / SR,
      share = t / IN
    if (t >= next && share < 1) {
      const rate = flaps[0] + (flaps[1] - flaps[0]) * share
      // No two flaps alike, and every other one falls short
      next = t + (1 + 0.22 * r()) / rate
      size = (count++ % 2 ? 0.6 : 1) * (1 + 0.35 * r())
      since = 0
    }
    // Swells all the way, and catches at the end
    const loud =
      share < 1
        ? (0.15 + 0.85 * ease(share * 1.15)) *
          ease(t / 0.1) *
          ease((IN - t) / 0.035)
        : 0
    const flap = size * Math.exp(-since / ring) * ease(since / 0.0008)
    const x = loud * (flap * (0.75 + 0.8 * r()) + air * r())
    inn[i] = mouth.reduce(
      (sum, [f, q, g], k) => sum + g * bands[k](x, f * (1 + 0.12 * share), q),
      0,
    )
    since += 1 / SR
    const o = (t - OUT) / (LASTS - OUT)
    if (o > 0) {
      const puff = ease(o / 0.12) * (1 - ease(o))
      // From "sh" to "oo"
      const hiss =
        s1(r(), 2700 - 1500 * ease(o), 1.6) +
        0.8 * s2(r(), 900 - 450 * ease(o), 2)
      phase += (TAU * (1750 - 850 * ease(o) + 25 * Math.sin(TAU * 7 * t))) / SR
      out[i] = puff * (shoo * hiss + whistle * Math.sin(phase))
    }
  }
  const most = inn.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
  return inn.map((v, i) => Math.tanh((2.2 * v) / most) * 0.95 + out[i])
}

/* The music */

const at = (bar) => bar * BAR
/**
 * The bars at which something else begins: the tune, the bassoon, the second king and
 * his silence, the lazy groove in three rounds, the children wake, the sun is up, and
 * the door slams. The children need no longer than one round of the sun to be gone.
 */
const [A, B, SCARE, C, D, E, BUILD, SUN, SLAM] = [
  2, 6, 10, 14, 18, 22, 26, 28, 32,
]
/** It isn't steady on its feet until the sun is up. */
const sway = (step) =>
  step < at(SUN) ? 0.022 * Math.sin(step * 1.7) + 0.022 : 0

/** The band that plays, a new one for each piece */
let b

// [step, half tones over the key note, length]
const TUNE = [
  [0, 7, 1],
  [1, 4, 1],
  [2, 2, 1],
  [3, 0, 1],
  [4, 2, 1],
  [5, 4, 1],
  [6, 7, 1],
  [7, 4, 1],
  [8, 2, 1],
  [9, 0, 1],
  [10, 2, 0.5],
  [10.5, 4, 0.5],
  [11, 2, 0.5],
  [11.5, 4, 0.5],
  [12, 7, 1],
  [13, 4, 1],
  [14, 7, 1],
  [15, 9, 1],
  [16, 4, 1],
  [17, 9, 1],
  [18, 7, 1],
  [19, 4, 1],
  [20, 2, 1],
  [21, 0, 3],
]
// The last time it climbs, to a note that wants to go home
const CLIMB = [
  ...TUNE.slice(0, 14),
  [12, 7, 1],
  [13, 9, 1],
  [14, 12, 1],
  [15, 14, 1],
  [16, 16, 1],
  [17, 19, 1],
  [18, 18, 6],
]
const KING = [0, 2, 3, 5, 7, 3, 7]

const Ch = {
  E: [28, [59, 64, 66, 68]],
  Cs: [37, [59, 61, 64, 68]],
  A: [33, [57, 61, 64, 68]],
  Bs: [35, [57, 61, 64, 66]],
  B7: [35, [57, 61, 63, 66]],
  Gs: [32, [58, 60, 63, 68]],
  F: [29, [60, 63, 65, 68]],
  Csm: [37, [56, 61, 65, 68]],
  Ds: [27, [58, 61, 65, 68]],
  B: [35, [59, 61, 63, 66]],
  Gm: [32, [59, 63, 66, 70]],
  EE: [28, [59, 63, 66, 68]],
  Fs: [30, [58, 61, 64, 68]],
}
const LAZY = [
  [C, ["E", "Cs", "A", "Bs"]],
  [D, ["Gs", "F", "Csm", "Ds"]],
  [E, ["B", "Gm", "EE", "Fs"]],
]
const FULL = [
  [BUILD, ["Bs", "B7"]],
  [SUN, ["E", "Cs", "A", "B7"]],
]
const chords = (list, f) =>
  list.forEach(([bar, names]) =>
    names.forEach((name, i) => f(at(bar + i), ...Ch[name], bar + i)),
  )

const strings = (s, m, steps, g = 1, pan = 0) => {
  const f = hz(m),
    len = steps * EIGHTH,
    flt = svf(() => 2600, 0.7)
  b.put(s, len + 0.4, 0.05 * g, pan, 0.5, (t) => {
    const v = 1 + 0.003 * Math.sin(TAU * 5.3 * t) * Math.min(1, t)
    return (
      flt(
        saw(TAU * f * t * v) +
          saw(TAU * f * t * 1.004 + 1) +
          saw(TAU * f * t * 0.996 + 2),
        t,
      ).lp *
      Math.min(1, t / 0.09) *
      gate(t, len, 0.12)
    )
  })
}
const flute = (s, m, steps, g = 1) => {
  const f = hz(m),
    len = steps * EIGHTH * 0.95,
    air = svf(() => f * 2, 2)
  b.put(s, len + 0.2, 0.13 * g, 0.25, 0.5, (t) => {
    const p = TAU * f * t + 0.06 * Math.sin(TAU * 5 * t) * Math.min(1, t * 3)
    return (
      (Math.sin(p) +
        0.22 * Math.sin(2 * p) +
        0.06 * Math.sin(3 * p) +
        0.05 * air(b.rnd(), t).bp) *
      Math.min(1, t / 0.05) *
      gate(t, len, 0.06)
    )
  })
}
const brush = (s, g, d = 0.09) => {
  const f = svf(() => 3200, 0.6)
  b.put(
    s,
    d * 5,
    0.15 * g,
    -0.15,
    0.15,
    (t) => f(b.rnd(), t).bp * Math.min(1, t / 0.025) * Math.exp(-t / d),
  )
}

const sleeper = (name) => {
  const x = snore(SLEEPERS[name])
  return (s, g, pan) => b.put(s, LASTS, g, pan, 0.2, (t, i) => x[i] ?? 0)
}
const [big, mid, late] = ["snuffler", "honk", "whistler"].map(sleeper)

/** The bars with snores: they all hold their breath after the king, but for one. */
const SNORING = Array.from({ length: BUILD }, (_, bar) => bar).filter(
  (bar) => bar < SCARE || bar >= SCARE + 3,
)
/** When the whistler snores, and nobody else does. */
const ALONE = at(SCARE + 3) + 1.6
/** When each of the three snores: one after the other, so that each is heard. */
const SNORES = [
  SNORING.filter((bar) => bar !== SCARE + 3).map((bar) => at(bar)),
  SNORING.filter((bar) => bar > 0 && bar !== SCARE + 3).map(
    (bar) => at(bar) + 3,
  ),
  SNORING.filter((bar) => bar > 0).map((bar) => at(bar) + 1.6),
]
/** When each note of the king is, the first time, and the second. */
const KINGS = [at(SCARE) + 3, at(E + 2) + 5].map((from) =>
  KING.map((_, i) => from + i),
)

/** Before the king comes again they twitch, and not from then on. */
const isBeforeKings = (step) =>
  (step < KINGS[0][0] || step >= at(C)) && step < KINGS[1][0]
/** The notes of the tune, and from the groove on also the beats between them. */
const NOTES = [
  ...new Set([
    ...[A, B, C, D, E].flatMap((bar) => TUNE.map(([step]) => at(bar) + step)),
    ...Array.from({ length: at(BUILD - C) }, (_, i) => at(C) + i),
  ]),
]
  .filter(isBeforeKings)
  .toSorted((one, other) => one - other)
/** The kick and the brush of the groove. */
const THUMPS = Array.from({ length: BUILD - C }, (_, i) => at(C + i))
  .flatMap((step) => [step, step + 3])
  .filter(isBeforeKings)

const tune = (bar, notes, play) =>
  notes.forEach(([s, n, l], i) => play(at(bar) + s, n, l, i))
const PARTS = {
  snores() {
    const loudness = (step) => {
      const bar = Math.floor(step / BAR)
      return bar < A ? 1.25 : bar >= C ? 0.6 : 0.8
    }
    const [low, middle, high] = SNORES
    for (const step of low) big(step, 0.25 * loudness(step), -0.4)
    for (const step of middle) mid(step, 0.2 * loudness(step), 0.35)
    for (const step of high)
      late(step, step === ALONE ? 0.42 : 0.2 * loudness(step), 0.75)
  },
  rhodes() {
    tune(A, TUNE, (s, n, l) => b.rhodes(s, [64 + n], l * 1.4, 2.1))
    ;[
      ["E", 0],
      ["E", 1],
      ["Cs", 2],
      ["E", 3],
    ].forEach(
      ([c, i]) =>
        i % 2 === 0 && b.rhodes(at(A + i), Ch[c][1].slice(0, 2), 9, 0.7),
    )
    tune(C, TUNE, (s, n, l) => b.rhodes(s, [64 + n], l * 1.3, 2.1))
    chords(LAZY, (s, r, v) => {
      b.rhodes(s, v, 2.2, 0.8)
      b.rhodes(s + 3.5, v, 2, 0.55)
    })
    chords(FULL, (s, r, v) => b.rhodes(s, v, 5.5, 0.9))
  },
  bassoon() {
    // It cracks on one note, and comes back to it.
    tune(B, TUNE, (s, n, l, i) =>
      i === 17
        ? (b.bassoon(s, 44 + n + 1, 0.4, 0.8),
          b.bassoon(s + 0.4, 44 + n, 0.7, 1))
        : b.bassoon(s, 44 + n, l * 1.2, 1.1),
    )
    ;["Gs", "Gs", "F", "Gs"].forEach((c, i) =>
      b.rhodes(at(B + i), Ch[c][1].slice(0, 3), 5, 0.5),
    )
    LAZY.slice(1).forEach(([bar, names]) =>
      names.forEach((c, i) => {
        const r = Ch[c][0] + 12
        b.bassoon(at(bar + i), r + 7, 2, 0.6)
        b.bassoon(
          at(bar + i) + 3,
          r + 4 - (/F|Cs$|Gm/.test(c) && c !== "Fs" ? 1 : 0),
          2.5,
          0.6,
        )
      }),
    )
  },
  king() {
    KING.forEach((n, i) =>
      b.pizz(KINGS[0][i], 40 + n, 2.3 + i * 0.12, 0.1),
    )
    // Again, nearer, with the band looking the other way
    KING.forEach((n, i) => {
      b.pizz(KINGS[1][i], 52 + n, 1.5, 0.5)
      b.pizz(KINGS[1][i], 40 + n, 1.5, -0.3)
    })
  },
  bass() {
    chords(LAZY, (s, r) => {
      b.bass(s, r, 2, 0.8)
      b.bass(s + 2.5, r + 12, 0.4, 0.5)
      b.bass(s + 3.5, r + 7, 1.2, 0.65)
      b.bass(s + 5, r + 12, 0.7, 0.5)
    })
    chords(FULL, (s, r, v, bar) => {
      if (bar === SLAM - 1) return b.bass(s, r, 6, 1)
      for (const [k, n, l] of [
        [0, 0, 1],
        [1, 12, 0.4],
        [1.5, 0, 0.5],
        [2.5, 7, 0.5],
        [3, 0, 1],
        [4, 12, 0.4],
        [4.5, 7, 0.5],
        [5.5, 12, 0.4],
      ])
        b.bass(s + k, r + n, l, k ? 0.8 : 1)
    })
  },
  drums() {
    chords(LAZY, (s, r, v, bar) => {
      b.kick(s, 0.5)
      if (bar % 2) b.kick(s + 2.5, 0.3)
      brush(s + 3.06, 1.3, 0.13)
      for (const k of [1, 2, 4, 5]) brush(s + k, 0.4)
      if (bar >= D) for (const k of [0, 2, 3, 5]) b.hat(s + k, 0.4)
    })
    for (let i = 0; i < 24; i++)
      b.snare(at(BUILD) + i * 0.5, 0.06 + 0.5 * (i / 24) ** 2)
    chords(FULL.slice(1), (s, r, v, bar) => {
      if (bar === SLAM - 1) {
        b.kick(s)
        for (let i = 0; i < 24; i++) b.snare(s + i * 0.25, 0.12 + i * 0.022)
        return
      }
      for (const k of [0, 1.5, 3.5]) b.kick(s + k, k ? 0.75 : 1)
      b.snare(s + 3, 0.9)
      b.snare(s + 2.5, 0.15)
      b.snare(s + 5.5, 0.25)
      for (let i = 0; i < 12; i++)
        b.hat(s + i / 2, [1, 0.4, 0.7][i % 3], i === 11)
    })
    for (const bar of [SUN, SLAM - 1])
      b.put(at(bar), 2, 0.15, -0.2, 0.3, (t) => b.rnd() * Math.exp(-t / 0.5))
  },
  sun() {
    tune(D, TUNE, (s, n, l) => b.piano(s, 68 + n, l, 0.75))
    tune(E, TUNE.slice(0, 18), (s, n, l) => {
      b.piano(s, 71 + n, l, 0.8)
      flute(s, 71 + n, l, 0.45)
    })
    // Up from the dark, a step at a time
    ;[59, 61, 63, 64, 66, 68, 69, 71, 73, 74, 75, 75].forEach((m, i) =>
      strings(at(BUILD) + i, m, 1.1, 0.5 + i * 0.07),
    )
    tune(SUN, CLIMB, (s, n, l) => {
      strings(s, 64 + n, l, 1.5, -0.3)
      strings(s, 76 + n, l, 1.5, 0.3)
      flute(s, 76 + n, l, 0.8)
      b.piano(s, 64 + n, l, 0.7)
    })
    chords(FULL, (s, r, v) =>
      v.forEach((m, i) => strings(s, m, 5.8, 0.55, -0.6 + i * 0.4)),
    )
  },
  brass() {
    chords(FULL.slice(1), (s, r, v, bar) => {
      if (bar === SLAM - 1)
        return [0, 1, 2, 3, 4, 5].forEach((k) =>
          b.brass(s + k, v, 1.2, 0.8 + k * 0.1),
        )
      b.brass(s, v, 2, 0.9)
      b.brass(s + 4.5, v, 0.5, 0.8)
      b.brass(s + 5.5, v, 0.6, 0.9)
      for (const k of [1.5, 2.5, 4, 5]) b.clav(s + k, v.slice(1), 0.5, 0.7)
    })
  },
}

/** From which bar on each is, and until which. */
const PIECES = {
  asleep: { from: 0, until: D },
  groove: { from: D, until: E },
  awake: { from: E, until: SLAM, isCutOff: true },
}
/** How long a piece still rings, and what is cut off is gone, in seconds. */
const RINGS = 3
const GONE = 0.012
/** For its peak, with nothing clipped once it is an MP3 */
const LOUDNESS = 0.92

const record = ({ from, until, isCutOff }) => {
  b = createBand({
    ...{ bpm: 15 / EIGHTH, sway },
    // 16 steps each, so there is room for all that rings, and nothing goes round.
    bars: 15,
    plays: (step) => step >= at(from) && step < at(until),
  })
  const [start, end] = [from, until].map((bar) =>
    Math.round(at(bar) * EIGHTH * SR),
  )
  const length = end - start + Math.round((isCutOff ? GONE : RINGS) * SR)
  const mix = [new Float64Array(length), new Float64Array(length)]
  for (const play of Object.values(PARTS))
    b.stem(play).forEach((x, side) => {
      for (let i = 0; i < length; i++) mix[side][i] += x[start + i]
    })
  const fade = (i) => Math.min(1, (length - i) / (GONE * SR))
  return mix.map((x) => x.map((v, i) => Math.tanh(v * 0.8) * fade(i)))
}

const folder = new URL("../assets/music/", import.meta.url)
const write = (name, [left, right]) => {
  const samples = new Float32Array(2 * left.length)
  left.forEach((v, i) =>
    samples.set([v * LOUDNESS, right[i] * LOUDNESS], 2 * i),
  )
  const path = new URL(`${name}.mp3`, folder).pathname
  const { status, error, stderr } = spawnSync(
    process.env.FFMPEG ?? "ffmpeg",
    [
      ...["-y", "-loglevel", "error", "-f", "f32le", "-ar", SR, "-ac", 2],
      ...["-i", "-", "-c:a", "libmp3lame", "-b:a", "160k", "-bitexact", path],
    ].map(String),
    { input: Buffer.from(samples.buffer) },
  )
  if (error) throw error
  if (status !== 0) throw new Error(String(stderr))
}

/** When steps of a piece are, in seconds. */
const timesIn = ({ from, until }, steps) =>
  steps
    .filter((step) => step >= at(from) && step < at(until))
    .map((step) =>
      Number(((step - at(from) + sway(step)) * EIGHTH).toFixed(3)),
    )

const seconds = {}
const heard = {}
for (const [name, piece] of Object.entries(PIECES)) {
  write(name, record(piece))
  heard[name] = {
    snores: SNORES.map((steps) => timesIn(piece, steps)),
    alone: timesIn(piece, [ALONE]),
    king: timesIn(piece, KINGS.flat()),
    notes: timesIn(piece, NOTES),
    thumps: timesIn(piece, THUMPS),
  }
  seconds[name] = Number((at(piece.until - piece.from) * EIGHTH).toFixed(3))
}
for (const [name, all] of Object.entries({ morning: seconds, snores: heard }))
  writeFileSync(new URL(`${name}.json`, folder), `${JSON.stringify(all)}\n`)
console.log(seconds)
