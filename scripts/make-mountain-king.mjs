/*
 * Makes the music of the first day: Grieg's "In the Hall of the Mountain King" over a dusty
 * break, which gets fuller and faster as the day gets more frantic:
 *
 *   node scripts/make-mountain-king.mjs
 *
 * It writes no recording but single notes, each different one once, and a score of when
 * they are played. So src/ui/music.ts can play it at any speed and as full as it likes:
 *
 * - assets/music/low.flac and high.flac: the notes, those with nothing high at half the rate
 * - assets/music/score.json: see `Score` in src/ui/score.ts
 *
 * It needs ffmpeg: FFMPEG says where it is, if it isn't in the PATH. An MP3 would be smaller,
 * but starts a moment late in some browsers, which would cut into every note.
 *
 * It has the instruments of the music of the later days, and is in the same hall.
 */
/* global console, process, Buffer */
import { spawnSync } from "node:child_process"
import { writeFileSync } from "node:fs"
import { createBand, SR } from "./band.mjs"
import {
  borrowerOf,
  chords,
  createKit,
  createOrchestra,
  cutUnder,
  loudnessOf,
  moved,
  playBreak,
  roughen,
  tune,
  warm,
} from "./orchestra.mjs"

/** The slowest it is ever played, in beats a minute, so that no held note is too short */
const BPM = 86
const SWING = 0.12

/* What is played */

/** Steps in a phrase of four bars */
const P = 64
const CREEPS = tune(
  `E4:2 F#4:2 G4:2 A4:2 B4:2 G4:2 B4:4 | A#4:2 F#4:2 A#4:4 A4:2 F4:2 A4:4
   E4:2 F#4:2 G4:2 A4:2 B4:2 G4:2 B4:2 E5:2 | D5:2 B4:2 G4:2 B4:2 D5:8`,
  P,
)
const UP =
  "B4:2 C#5:2 D#5:2 E5:2 F#5:2 D#5:2 F#5:4 G5:2 D#5:2 G5:4 F#5:2 D#5:2 F#5:4"
const DARK = {
  list: chords("Em:16 F#7:8 F7:8 Em:16 G6:8 Bm7:8", P),
  notes: CREEPS,
  // Ours: somebody who has seen him
  long: tune("G5:12 E5:4 | F#5:8 A5:8 | G5:12 B5:4 | D6:8 B5:8", P),
}
const HIGH = {
  list: chords("B7:16 Baug:8 B7:8 B7:16 Baug:8 B7:8", P),
  notes: tune(`${UP} ${UP}`, P),
  long: tune("D#5:12 F#5:4 | G5:8 F#5:8 | B5:12 A5:4 | G5:8 F#5:8", P),
}
const FORM = [DARK, DARK, HIGH, DARK, DARK, HIGH, HIGH, DARK]
const STEPS = FORM.length * P

/**
 * Every part, which plays all the way through: how full it is, is up to who plays it.
 * `from` and `to` are how frantic it is as the part begins to be heard, and as it is all
 * there. The rest is as in the layers of `perform` in scripts/orchestra.mjs.
 */
const partsFor = (kit) => {
  /** Chords that are bowed or sung anew in the middle of a bar */
  const halves = (list) =>
    list.flatMap((chord) =>
      Array.from({ length: chord.steps / 8 }, (_, i) => ({
        ...{ ...chord, at: chord.at + 8 * i, steps: 8 },
      })),
    )
  const { play, line, pad, arp, low, chop, beat, inner, roll } = kit
  const each = (f) => () => FORM.forEach((round, i) => f(i * P, round, i))
  return {
    strings: {
      ...{ from: -1, to: 0, level: -2, cut: 50, hall: 0.35 },
      play: each((o, { list, notes }) => {
        line("pizz", o, notes, 1.2, { up: -12, pan: 0 })
        chop("pizz", o, list, "....o.......o...", { low: 57, count: 3, g: 0.8 })
      }),
    },
    bassoon: {
      ...{ from: 0, to: 0.1, level: -5, rough: 0.7, hall: 0.35 },
      play: each((o, { notes }) => line("bassoon", o, notes, 1)),
    },
    break: {
      ...{ from: 0.06, to: 0.22, level: 2, leads: 0.5 },
      ...{ cut: 35, rough: 1.6, hall: 0.12 },
      play: each((o, _, i) => playBreak(kit, o, 4, { rushes: i % 2 === 1 })),
    },
    piano: {
      ...{ from: 0.05, to: 0.18, level: -7, rough: 1.2, hall: 0.3 },
      play: each((o, { list }) =>
        chop("piano", o, list, "x...o...x...o...", {
          low: 52,
          count: 3,
          long: 3.4,
        }),
      ),
    },
    bass: {
      ...{ from: 0.16, to: 0.32, level: -2, cut: 28, hall: 0 },
      play: each((o, { list }) => {
        low("bass", o, list, [
          [0, 1, 3],
          [3, 8, 1, 0.7],
          [6, 1, 1, 0.8],
          [8, 1, 2, 0.9],
          [11, 8, 1, 0.6],
          [14, 5, 1, 0.7],
        ])
        low("sub", o, list, [
          [0, 1, 7, 0.5],
          [8, 1, 7, 0.5],
        ])
      }),
    },
    cellos: {
      ...{ from: 0.2, to: 0.34, level: -4, cut: 60, hall: 0.35 },
      play: each((o, { notes }) =>
        line("celliShort", o, notes, 1, { up: -12, pan: 0.2 }),
      ),
    },
    pads: {
      ...{ from: 0.26, to: 0.42, level: -8, hall: 0.6 },
      play: each((o, { list }) =>
        pad("violas", o, halves(list), { low: 56, count: 3 }),
      ),
    },
    solo: {
      ...{ from: 0.32, to: 0.46, level: -3, hall: 0.8 },
      play: each((o, { long }) => line("solo", o, long, 1, { pan: -0.1 })),
    },
    violas: {
      ...{ from: 0.36, to: 0.5, level: -5, hall: 0.35 },
      play: each((o, { notes }) =>
        line("violasShort", o, notes, 1, { pan: -0.2 }),
      ),
    },
    violins: {
      ...{ from: 0.42, to: 0.58, level: -3, hall: 0.4 },
      play: each((o, { notes }) =>
        line("violinsShort", o, notes, 1, { up: 12, pan: -0.4 }),
      ),
    },
    inner: {
      ...{ from: 0.46, to: 0.62, level: -7, hall: 0.5 },
      play: each((o, { list }) =>
        inner("celli", o, halves(list), { from: 53 }),
      ),
    },
    sweep: {
      ...{ from: 0.52, to: 0.7, level: -3, hall: 0.7 },
      play: each((o, { long }) => line("violins", o, long, 1, { pan: 0.2 })),
    },
    brass: {
      ...{ from: 0.62, to: 0.82, level: -7, rough: 0.6, hall: 0.5 },
      play: each((o, { list }) =>
        chop("brass", o, list, "..............x. ..............xx", {
          low: 52,
          count: 4,
          long: 2,
        }),
      ),
    },
    adrift: {
      ...{ from: 0.66, to: 0.8, level: -9, hall: 0.6 },
      play: each((o, { list }) =>
        arp("violinsShort", o, list, {
          low: 71,
          order: [2, 0, 1, -1, 0],
          pan: 0.6,
        }),
      ),
    },
    ghosts: {
      ...{ from: 0.7, to: 0.9, level: -8, hall: 1 },
      play: each((o, { list }) =>
        pad("choir", o, halves(list), { low: 57, count: 3 }),
      ),
    },
    horns: {
      ...{ from: 0.78, to: 0.95, level: -5, rough: 0.6, hall: 0.5 },
      play: each((o, { notes }) => line("horn", o, notes, 1, { up: -12 })),
    },
    madness: {
      ...{ from: 0.82, to: 1, level: -4, cut: 28, hall: 0.6 },
      play: each((o, { notes }) => {
        line("violinsShort", o, moved(notes, 24), 1.3, { pan: 0.4 })
        beat("tambourine", o, P, "x-o-x-o-")
        beat("ride", o, P, "x.o.")
        play.crash(o)
        play.bigDrum(o)
        play.scratch(o + P / 2 - 4, 4, 2)
        roll("timpani", o + P, 16, 0.9)
      }),
    },
  }
}

/**
 * What is played on top as the band comes in at a sudden jump. Each is as loud as in
 * the part it is named by.
 */
const crashFor = ({ play }) => ({
  break: () => {
    play.oldKick(0)
    play.highSnare(0)
  },
  brass: () => play.brass(0, [52, 59, 64, 67, 71], 3, 1.5),
  madness: () => {
    play.crash(0, 1.6)
    play.bigDrum(0, 1.2)
  },
})

/* How it is written down */

/** Only what is made of noise has anything to lose above 10 kHz. */
const NOISY = /^(hiss|oldSnare|highSnare|scratch|swell)/
/** Those are the same for every length but for their end, and held as the score says. */
const BORROWED = /^(piano|bassoon|bass|brass) (\d+),([\d.]+)/
const HELD = /^(\w+ \d+) ([\d.]+)$/
/** What is held rings on for this long, in seconds. */
const RINGS = 0.1
/** The same drum is never the same twice, and many players differ from left to right. */
const NOISES = 3
const SIDES = 2
const IS_WIDE = /^(violins|violas|celli)/
const variantsOf = (key) =>
  NOISY.test(key) ? NOISES : IS_WIDE.test(key) ? SIDES : 1

const asked = []
const band = createBand({
  ...{ bpm: BPM, bars: 1 },
  onNote: (note) => asked.push(note),
})
let seed = 11
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647

/** All different sounds, by what they are, and the notes of the part that is played */
const sounds = new Map()
let notes = []
let part = null
const soundOf = (key, secs, make) => {
  const { cut = 140, rough = 0 } = part
  const [, name, m] = BORROWED.exec(key) ?? []
  const [, held, steps] = HELD.exec(key) ?? []
  // How hard a bass is plucked is a sound of its own.
  const own = name ? `${name} ${m} ${key.split(" ").slice(2).join(" ")}` : key
  const isHeld = Boolean(name) || Number(steps) > 0
  const id = `${cut} ${rough} ${Number(steps) > 0 ? held : own}`
  const known = sounds.get(id) ?? {
    ...{
      id,
      isHeld,
      cut,
      rough,
      isNoisy: NOISY.test(key),
      variants: variantsOf(key),
    },
    ...{ secs: 0, make: null, uses: 0 },
  }
  sounds.set(id, known)
  // The longest is made, as the others are the same, ended sooner.
  if (secs > known.secs) Object.assign(known, { secs, make })
  const lasts =
    Number(steps) > 0 ? Number(steps) * band.S16 * 0.96 + RINGS : secs
  return { sound: known, which: known.uses++ % known.variants, lasts }
}
const put = (key, step, secs, gain, pan, send, make) =>
  notes.push({ step, gain, pan, send, ...soundOf(key, secs, make) })
const borrow = borrowerOf(band, asked, put)
const kit = createKit(createOrchestra({ band, put, borrow, random }), put)

const PARTS = partsFor(kit)
const names = Object.keys(PARTS)
const written = (name, play) => {
  notes = []
  part = PARTS[name]
  play()
  return notes
}
const scored = names.map((name) => written(name, PARTS[name].play))
const crashed = Object.entries(crashFor(kit)).map(([name, play]) => [
  names.indexOf(name),
  written(name, play),
])

/** Each as it is heard, but for how loud, with `takes` of it */
for (const sound of sounds.values()) {
  const { make, secs, cut, rough, uses, variants } = sound
  sound.takes = Array.from({ length: Math.min(uses, variants) }, () => {
    const f = make()
    const count = Math.round(secs * SR)
    const x = Float64Array.from(
      { length: count },
      (_, i) => f(i / SR, i) * Math.min(1, (count - i) / 200),
    )
    cutUnder(x, cut)
    if (rough) roughen(x, rough)
    warm(x)
    return { x }
  })
}

const swung = (s) => s + (Math.floor(s) % 2 ? SWING : 0)
const N = Math.round(STEPS * band.S16 * SR)
/** How much louder each part is than it was made, for it to be as loud as it should be */
const trims = scored.map((all, i) => {
  const { level } = PARTS[names[i]]
  const sides = [new Float64Array(N), new Float64Array(N)]
  for (const { step, gain, pan, sound, which, lasts } of all) {
    const from = Math.round(swung(step) * band.S16 * SR)
    const { x } = sound.takes[which]
    const count = sound.isHeld
      ? Math.min(x.length, Math.round(lasts * SR))
      : x.length
    const angle = ((pan + 1) * Math.PI) / 4
    const [left, right] = [gain * Math.cos(angle), gain * Math.sin(angle)]
    for (let k = 0; k < count; k++) {
      const at = (((from + k) % N) + N) % N
      sides[0][at] += x[k] * left
      sides[1][at] += x[k] * right
    }
  }
  return 10 ** ((level - loudnessOf(sides)) / 20)
})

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
const kept = []
for (const { takes, isNoisy, isHeld } of sounds.values())
  for (const take of takes) {
    const file = isNoisy ? "high" : "low"
    const { rate, x: all } = files[file]
    const samples = isNoisy ? take.x : halved(take.x)
    const most = samples.reduce((max, v) => Math.max(max, Math.abs(v)), 0)
    let end = samples.length
    while (Math.abs(samples[end - 1]) < most * 0.003) end -= 1
    const start = all.length / rate
    for (let i = 0; i < end; i++)
      all.push((samples[i] / most) * Math.min(1, (end - i) / (FADE * rate)))
    for (let i = 0; i < GAP * rate; i++) all.push(0)
    Object.assign(take, { most, id: kept.length })
    kept.push({ file, start, seconds: end / rate, isHeld })
  }
const writeFlac = (path, x, rate) => {
  const samples = Int16Array.from(x, (v) => Math.round(v * 32767 * 0.98))
  const { status, error, stderr } = spawnSync(
    process.env.FFMPEG ?? "ffmpeg",
    [
      ...["-y", "-loglevel", "error", "-f", "s16le", "-ar", rate, "-ac", 1],
      ...["-i", "-", "-compression_level", 12, "-bitexact", path],
    ].map(String),
    { input: Buffer.from(samples.buffer) },
  )
  if (error) throw error
  if (status !== 0) throw new Error(String(stderr))
}
const folder = new URL("../assets/music/", import.meta.url)
for (const [name, { rate, x }] of Object.entries(files))
  writeFlac(new URL(`${name}.flac`, folder).pathname, x, rate)

/** For it to be as loud as the rest of the game expects, from calm to frantic */
const LOUDNESS = 0.045
const round = (value, digits) => Number(value.toFixed(digits))
/** In the order they come in, as `Note` in src/ui/score.ts */
const rowsOf = (all, index, at) => {
  const { hall = 0.25 } = PARTS[names[index]]
  return all.map(({ step, gain, pan, send, sound, which, lasts }) => {
    const { most, id } = sound.takes[which]
    return [
      ...[round(at(step), 3), id],
      round(gain * trims[index] * most * LOUDNESS, 5),
      ...[round(lasts, 3), round(pan, 2), round(3 * hall * send, 2)],
    ]
  })
}
const inOrder = (rows) => rows.sort(([one], [other]) => one - other)
const lines = (rows) => rows.map((row) => JSON.stringify(row)).join(",\n")
const parts = names.map((name, i) => {
  const { from, to, leads } = PARTS[name]
  const rows = inOrder(
    rowsOf(scored[i], i, (step) => swung((step + STEPS) % STEPS)),
  )
  const head = JSON.stringify({ name, from, to, leads }).slice(0, -1)
  return `${head},"notes":[\n${lines(rows)}\n]}`
})
const crash = crashed.flatMap(([i, all]) => rowsOf(all, i, () => 0))
const heard = kept.map(({ file, start, seconds, isHeld }) => [
  ...[file, round(start, 5), round(seconds, 4), isHeld ? 1 : 0],
])
writeFileSync(
  new URL("score.json", folder),
  `{"bpm":${BPM},"steps":${STEPS},"sounds":[\n${lines(heard)}\n],"parts":[\n${parts.join(",\n")}\n],"crash":[\n${lines(crash)}\n]}\n`,
)
console.log({
  sounds: kept.length,
  notes: scored.flat().length,
  seconds: Object.values(files).map(({ rate, x }) => x.length / rate),
})
