/*
 * A whole orchestra for the scripts that make music: the band of band.mjs with many more
 * instruments, chords by their names, and a mixer that sets every layer by how loud it is
 * to an ear. A step is a sixteenth note, unless a piece says otherwise.
 */
import { createBand, hz, SR, svf, TAU } from "./band.mjs"

/* Notes and chords */

const LETTERS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const pitchClass = (name) =>
  LETTERS[name[0]] + (name[1] === "#" ? 1 : name[1] === "b" ? -1 : 0)
/** "C#5" as a MIDI number, with C4 in the middle */
export const midi = (name) => {
  const [, letter, octave] = /^([A-G][#b]?)(-?\d)$/.exec(name) ?? []
  if (!letter) throw new Error(`No note: ${name}`)
  return pitchClass(letter) + 12 * (Number(octave) + 1)
}
const parts = (text) =>
  text
    .trim()
    .split(/[\s|]+/)
    .filter(Boolean)
    .map((part) => part.split(":"))

/** "G5:1 r:2 E5:4" as [step, note, length], where r is a rest and | is only for the eye. */
export const tune = (text, steps) => {
  let at = 0
  const notes = parts(text).flatMap(([name, length]) => {
    const note = [at, name === "r" ? null : midi(name), Number(length)]
    at += Number(length)
    return name === "r" ? [] : [note]
  })
  if (steps !== undefined && at !== steps)
    throw new Error(`${at} steps and not ${steps}: ${text}`)
  return notes
}

const KINDS = {
  "": [0, 4, 7],
  m: [0, 3, 7],
  7: [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  6: [0, 4, 7, 9],
  m6: [0, 3, 7, 9],
  add9: [0, 4, 7, 14],
  maj9: [0, 4, 7, 11, 14],
  m9: [0, 3, 7, 10, 14],
  9: [0, 4, 7, 10, 14],
  "7b9": [0, 4, 7, 10, 13],
  sus4: [0, 5, 7],
  "7sus": [0, 5, 7, 10],
  "7b5": [0, 4, 6, 10],
  dim7: [0, 3, 6, 9],
  aug: [0, 4, 8],
  m7b5: [0, 3, 6, 10],
}
/** "Am:8 E7/G#:8" as the chords of a phrase, each with its tones and its bass. */
export const chords = (text, steps) => {
  let at = 0
  const list = parts(text).map(([name, length]) => {
    const [, root, kind, under] =
      /^([A-G][#b]?)([^/]*)(?:\/([A-G][#b]?))?$/.exec(name) ?? []
    if (!KINDS[kind]) throw new Error(`No chord: ${name}`)
    const tones = KINDS[kind].map((each) => (pitchClass(root) + each + 12) % 12)
    const chord = {
      ...{ name, at, steps: Number(length), tones },
      bass: (pitchClass(under ?? root) + 12) % 12,
    }
    at += chord.steps
    return chord
  })
  if (steps !== undefined && at !== steps)
    throw new Error(`${at} steps and not ${steps}: ${text}`)
  return list
}
export const chordIn = (list, step) =>
  list.findLast(({ at }) => at <= step) ?? list[0]
/**
 * Its lowest `count` notes from `low` up: so chords next to each other lie close. Of two
 * tones that are only half a tone apart it leaves out the higher one, which is mostly the
 * root: the bass has that, and both in every layer would be mud.
 */
export const voicing = ({ tones }, low, count) => {
  const clear = tones.filter((tone) => !tones.includes((tone + 11) % 12))
  const found = []
  for (let m = low; found.length < count; m++)
    if (clear.includes(m % 12)) found.push(m)
  return found
}
/** The bass note of a chord, from `low` up */
export const bassOf = ({ bass }, low = 28) => low + ((bass - low + 120) % 12)

/** The same tune elsewhere, or drawn out */
export const moved = (notes, by) => notes.map(([s, m, l]) => [s, m + by, l])
export const stretched = (notes, by) =>
  notes.map(([s, m, l]) => [s * by, m, l * by])
export const later = (notes, by) => notes.map(([s, m, l]) => [s + by, m, l])
/** With other notes in place of some, such as F for F# to make it minor */
export const altered = (notes, by) =>
  notes.map(([s, m, l]) => [s, m + (by[m % 12] ?? 0), l])

/* The instruments */

const SIZE = 4096
const tables = new Map()
/** One round of a sound with these harmonics, with none too high for the recording. */
const waveOf = (name, harmonics, hertz) => {
  const most = Math.max(1, Math.min(40, Math.floor(15000 / hertz)))
  const key = `${name} ${most}`
  const known = tables.get(key)
  if (known) return known
  const table = new Float64Array(SIZE + 1)
  for (let h = 1; h <= most; h++) {
    const size = harmonics(h)
    if (size)
      for (let i = 0; i <= SIZE; i++)
        table[i] += size * Math.sin((TAU * h * i) / SIZE)
  }
  tables.set(key, table)
  return table
}
const read = (table, phase) => {
  const at = (phase - Math.floor(phase)) * SIZE,
    i = Math.floor(at)
  return table[i] + (table[i + 1] - table[i]) * (at - i)
}
const near = (h, middle, width) => Math.exp(-(((h - middle) / width) ** 2))
const always = () => 1
const struck = (seconds) => (t) => Math.exp(-t / seconds)

/**
 * What the wood of a violin does to each harmonic, by its hertz. `size` is how much bigger
 * the instrument is, which has all of it lower.
 */
const wood =
  (steep, size = 1) =>
  (h, hertz) => {
    const f = h * hertz * size
    return (
      (1 / h ** steep) *
      (0.35 +
        0.8 * near(f, 290, 90) +
        0.9 * near(f, 480, 130) +
        0.5 * near(f, 1100, 350) +
        0.75 * near(f, 2700, 800)) *
      (f > 4500 ? (4500 / f) ** 2 : 1)
    )
  }
/** Many players of one kind, who hold their notes: each swells a little and gives way. */
const held = (size, gain, more) => ({
  ...{ dark: wood(1.5, size), bright: wood(0.85, size), isFixed: true },
  blend: (t, len) => 0.2 + 0.4 * Math.sin(Math.PI * Math.min(1, t / len)),
  loud: (t, len) => 0.62 + 0.38 * Math.sin(Math.PI * Math.min(1, t / len)),
  ...{ players: 5, spread: 11, rise: 0.16, rings: 0.22, waver: 16 },
  ...{ breath: 0.012, send: 0.6, gain, isWide: true, ...more },
})
/** The same players with short bows */
const bowed = (size, gain) =>
  held(size, gain, {
    blend: (t) => 0.25 + 0.5 * Math.exp(-t / 0.05),
    loud: (t) => 0.25 + 0.75 * Math.exp(-t / 0.11),
    ...{ players: 4, rise: 0.012, rings: 0.05, waver: 0, breath: 0.03 },
  })
const sections = {
  violins: held(1, 0.09),
  violas: held(1.35, 0.1),
  celli: held(2.2, 0.12),
  basses: held(3.4, 0.16, { players: 3, spread: 7 }),
  violinsShort: bowed(1, 0.11),
  violasShort: bowed(1.35, 0.12),
  celliShort: bowed(2.2, 0.15),
  // One alone in front of them
  solo: held(1, 0.11, {
    ...{ players: 1, spread: 0, rise: 0.07, rings: 0.12, waver: 26 },
    ...{ breath: 0.02, isWide: false },
  }),
}

/**
 * `dark` and `bright` are how big each harmonic is, and `blend` how bright it is as time
 * goes by. `apart` is by how many cents each of its strings or pipes is off. `rings`
 * is for how many seconds it goes on after its end, and `lasts` how long it takes if
 * it is struck, however long the note.
 */
const VOICES = {
  ...sections,
  strings: {
    dark: (h) => 1 / h ** 1.7,
    bright: (h) => 1 / h ** 1.05,
    blend: (t) => 0.35 + 0.25 * Math.min(1, t / 0.4),
    ...{ apart: [-9, -3, 4, 10], rise: 0.07, rings: 0.18, gain: 0.05 },
    ...{ waver: 9, send: 0.45, breath: 0.012 },
  },
  // Many bows that bite, for what is quick
  spiccato: {
    dark: (h) => 1 / h ** 1.6,
    bright: (h) => 1 / h,
    blend: struck(0.06),
    loud: struck(0.16),
    ...{ apart: [-8, 0, 7], rise: 0.006, rings: 0.06, gain: 0.09 },
    ...{ send: 0.4, breath: 0.03 },
  },
  cello: {
    dark: (h) => (1 / h ** 1.35) * (1 + near(h, 3, 1.5)),
    bright: (h) => 1 / h ** 0.9,
    blend: (t) => 0.25 + 0.2 * Math.min(1, t / 0.3),
    ...{ apart: [-4, 4], rise: 0.05, rings: 0.12, gain: 0.08 },
    ...{ waver: 14, send: 0.4 },
  },
  flute: {
    dark: (h) => [0, 1, 0.25, 0.07, 0.02][h] ?? 0,
    ...{ apart: [0], rise: 0.04, rings: 0.08, gain: 0.13 },
    ...{ waver: 12, send: 0.5, breath: 0.04 },
  },
  clarinet: {
    dark: (h) => (h % 2 ? 1 / h ** 1.2 : 0.06 / h),
    bright: (h) => (h % 2 ? 1 / h ** 0.7 : 0.15 / h),
    blend: (t) => 0.3 * Math.exp(-t / 0.15) + 0.1,
    ...{ apart: [0], rise: 0.025, rings: 0.05, gain: 0.11 },
    ...{ waver: 6, send: 0.35, breath: 0.01 },
  },
  // As nasal as they come
  oboe: {
    dark: (h) => 0.4 * near(h, 1, 1.2) + near(h, 3.5, 1.7) + 0.2 / h,
    bright: (h) => near(h, 5, 3) + 0.4 / h,
    blend: (t) => 0.4 * Math.exp(-t / 0.1) + 0.2,
    ...{ apart: [0, 5], rise: 0.02, rings: 0.04, gain: 0.06 },
    ...{ waver: 16, send: 0.35 },
  },
  horn: {
    dark: (h) => 1 / h ** 2.1,
    bright: (h) => 1 / h ** 1.2,
    blend: (t) => 0.5 * Math.exp(-t / 0.25) + 0.15,
    ...{ apart: [-5, 5], rise: 0.045, rings: 0.12, gain: 0.09 },
    ...{ waver: 5, send: 0.55 },
  },
  trumpet: {
    dark: (h) => 1 / h ** 1.4,
    bright: (h) => (h < 14 ? 1 / h ** 0.6 : 0),
    blend: (t) => 0.55 * Math.min(1, t / 0.03) * Math.exp(-t / 0.35) + 0.2,
    ...{ apart: [-3, 4], rise: 0.014, rings: 0.05, gain: 0.05 },
    ...{ waver: 8, send: 0.35 },
  },
  tuba: {
    dark: (h) => 1 / h ** 1.9,
    bright: (h) => 1 / h ** 1.1,
    blend: struck(0.12),
    loud: (t) => 0.6 + 0.4 * Math.exp(-t / 0.12),
    ...{ apart: [0], rise: 0.015, rings: 0.05, gain: 0.26, send: 0.12 },
  },
  // They sing "ah"
  choir: {
    dark: (h, hertz) =>
      (1 / h) *
      (0.15 +
        near(h * hertz, 700, 260) +
        0.7 * near(h * hertz, 1150, 260) +
        0.3 * near(h * hertz, 2700, 500)),
    ...{ isFixed: true, apart: [-14, -5, 6, 15], rise: 0.14, rings: 0.3 },
    ...{ gain: 0.09, waver: 18, send: 0.7, breath: 0.02 },
  },
  organ: {
    dark: (h) =>
      ({ 1: 1, 2: 0.7, 3: 0.35, 4: 0.5, 6: 0.2, 8: 0.25, 16: 0.06 })[h] ?? 0,
    ...{ apart: [-2, 3], rise: 0.02, rings: 0.09, gain: 0.05, send: 0.6 },
  },
  accordion: {
    dark: (h) => (1 / h) * (h % 2 ? 1 : 0.7),
    ...{ apart: [-10, 0, 11], rise: 0.025, rings: 0.05, gain: 0.05 },
    ...{ send: 0.25 },
  },
  harpsichord: {
    dark: (h) => 0.5 / h ** 0.5 + near(h, 5, 4) * 0.4,
    bright: (h) => 1 / h ** 0.25,
    blend: struck(0.05),
    loud: struck(0.45),
    ...{ apart: [0, 3], rise: 0.001, rings: 0.06, gain: 0.035, send: 0.25 },
  },
  harp: {
    dark: (h) => 1 / h ** 2.2,
    bright: (h) => 1 / h ** 1.1,
    blend: struck(0.07),
    loud: struck(0.55),
    ...{ apart: [0], rise: 0.002, lasts: 1.6, gain: 0.16, send: 0.45 },
  },
  // A long neck and thin strings in pairs
  saz: {
    dark: (h) => 1 / h ** 0.8,
    bright: (h) => 1 / h ** 0.2,
    blend: struck(0.09),
    loud: struck(0.28),
    ...{ apart: [-6, 6], rise: 0.001, lasts: 0.8, gain: 0.05, send: 0.25 },
  },
  marimba: {
    dark: (h) => ({ 1: 1, 4: 0.12 })[h] ?? 0,
    bright: (h) => ({ 1: 0.8, 4: 0.7, 10: 0.25 })[h] ?? 0,
    blend: struck(0.025),
    loud: struck(0.22),
    ...{ apart: [0], rise: 0.002, lasts: 0.9, gain: 0.2, send: 0.3 },
  },
  xylophone: {
    dark: (h) => ({ 1: 1, 3: 0.4 })[h] ?? 0,
    bright: (h) => ({ 1: 0.7, 3: 0.8, 6: 0.5 })[h] ?? 0,
    blend: struck(0.02),
    loud: struck(0.09),
    ...{ apart: [0], rise: 0.001, lasts: 0.45, gain: 0.15, send: 0.35 },
  },
  vibraphone: {
    dark: (h) => ({ 1: 1, 4: 0.12 })[h] ?? 0,
    loud: (t) => Math.exp(-t / 1.1) * (1 + 0.25 * Math.sin(TAU * 5 * t)),
    ...{ apart: [0], rise: 0.003, rings: 0.5, gain: 0.12, send: 0.5 },
  },
  // Two saws that rub against each other, behind a door that opens and shuts
  growl: {
    dark: (h) => (h < 5 ? 1 / h : 1 / h ** 2.6),
    bright: (h) => (h < 24 ? 1 / h ** 0.9 : 0),
    blend: (t) => 0.22 + 0.2 * Math.sin(TAU * 1.4 * t - 1),
    ...{ apart: [-17, 0, 16], rise: 0.01, rings: 0.05, gain: 0.2, send: 0.04 },
  },
  // Pulled up too high to be a synthesizer's bass, too low to be anything else
  sub: {
    dark: (h) => ({ 1: 1, 2: 0.22, 3: 0.1 })[h] ?? 0,
    loud: (t) => 0.55 + 0.45 * Math.exp(-t / 0.25),
    ...{ apart: [0], rise: 0.008, rings: 0.06, gain: 0.34, send: 0 },
  },
}

/** What is struck and rings out of tune: [times the pitch, size, seconds] */
const BELLS = {
  celesta: [
    [1, 1, 0.7],
    [3, 0.12, 0.25],
    [4.02, 0.3, 0.12],
  ],
  glockenspiel: [
    [1, 1, 0.9],
    [2.76, 0.4, 0.3],
    [5.4, 0.25, 0.1],
  ],
  musicBox: [
    [1, 1, 0.5],
    [2.98, 0.45, 0.16],
    [6.2, 0.2, 0.05],
  ],
  churchBell: [
    [0.5, 0.6, 3],
    [1, 1, 2],
    [1.19, 0.6, 1.6],
    [1.5, 0.4, 1.2],
    [2, 0.7, 0.9],
    [2.67, 0.3, 0.5],
  ],
}

/** Everybody who plays. What they play goes to `put`, or to `borrow` if the band has it. */
export const createOrchestra = ({ band, put, borrow, random }) => {
  const { S16, rnd } = band
  /** Nobody is ever quite on the beat, nor twice as loud. */
  const human = (s, g) => [s + 0.045 * random(), g * (0.9 + 0.2 * random())]

  const voice =
    (name, { pan: usual = 0 } = {}) =>
    (step, notes, steps, g = 1, pan = usual) => {
      const {
        dark,
        bright = dark,
        blend = always,
        loud = always,
        players,
        spread,
        apart = Array.from(
          { length: players },
          (_, i) => spread * ((2 * i + 1) / players - 1),
        ),
        rise,
        rings = 0.05,
        lasts,
        gain,
        waver = 0,
        send,
        breath = 0,
        isFixed,
        isWide,
      } = VOICES[name]
      for (const m of [notes].flat()) {
        const [s, own] = human(step, g)
        const f = hz(m)
        const label = isFixed ? `${name} ${m}` : name
        const a = waveOf(`${label} dark`, (h) => dark(h, f), f)
        const b = waveOf(`${label} bright`, (h) => bright(h, f), f)
        const len = steps * S16 * 0.96
        const secs = lasts ?? len + rings * 4
        const how = [s, secs, (gain * own) / Math.sqrt(apart.length), pan, send]
        if (players) {
          // Each has a pitch, a waver and a moment to come in that is their own.
          const make = () => {
            const all = apart.map((cents) => ({
              ...{
                phase: random(),
                off: random() * TAU,
                late: 0.03 * random(),
              },
              speed: (f * 2 ** ((cents + 3 * random()) / 1200)) / SR,
              pace: 4.6 + 1.3 * random(),
              deep: (waver / 1731) * (0.7 + 0.6 * random()),
            }))
            const air = svf(() => Math.min(9000, f * 2), 1.2)
            const up = Math.min(rise, 0.3 * len)
            return (t) => {
              const share = blend(t, len)
              let sum = 0
              for (const one of all) {
                const { off, late, speed, pace, deep } = one
                const wide = deep * Math.min(1, Math.max(0, t - 0.12) / 0.5)
                one.phase += speed * (1 + wide * Math.sin(TAU * pace * t + off))
                if (t < late) continue
                const sound =
                  read(a, one.phase) * (1 - share) + read(b, one.phase) * share
                sum += sound * Math.min(1, (t - late) / up)
              }
              sum += 8 * breath * air(rnd(), t).bp * Math.min(1, t / up)
              return (
                sum *
                loud(t, len) *
                (t < len ? 1 : Math.exp(-(t - len) / rings))
              )
            }
          }
          const sides = isWide ? [pan - 0.35, pan + 0.35] : [pan]
          for (const side of sides)
            put(`${name} ${m} ${steps}`, s, secs, how[2], side, send, make)
          continue
        }
        put(`${name} ${m} ${lasts ? 0 : steps}`, ...how, () => {
          const phases = apart.map(() => random())
          const speeds = apart.map((cents) => (f * 2 ** (cents / 1200)) / SR)
          const off = random() * TAU
          const pace = 4.8 + 0.8 * random()
          const air = breath ? svf(() => Math.min(9000, f * 2), 1.2) : null
          return (t) => {
            const bend = waver
              ? 1 +
                (waver / 1731) *
                  Math.min(1, t / 0.5) *
                  Math.sin(TAU * pace * t + off)
              : 1
            const share = blend(t)
            let sum = 0
            for (let i = 0; i < phases.length; i++) {
              phases[i] += speeds[i] * bend
              sum +=
                read(a, phases[i]) * (1 - share) + read(b, phases[i]) * share
            }
            if (air) sum += 8 * breath * air(rnd(), t).bp
            const end = lasts ? 1 : t < len ? 1 : Math.exp(-(t - len) / rings)
            return sum * loud(t) * Math.min(1, t / rise) * end
          }
        })
      }
    }
  const bell =
    (name, gain, usual = 0.3) =>
    (step, notes, steps, g = 1, pan = usual) => {
      for (const m of [notes].flat()) {
        const [s, own] = human(step, g)
        const f = hz(m)
        const rung = BELLS[name].filter(([times]) => f * times < 16000)
        const secs = 3.5 * Math.max(...rung.map(([, , each]) => each))
        put(`${name} ${m}`, s, secs, gain * own, pan, 0.5, () => (t) => {
          let sum = 0
          for (const [times, size, each] of rung)
            sum += size * Math.sin(TAU * f * times * t) * Math.exp(-t / each)
          return sum * Math.min(1, t / 0.001)
        })
      }
    }
  /** Noise through a filter, that dies away in `d` seconds */
  const hiss =
    ({ hertz, q = 0.7, kind = "bp", d, gain, pan, send = 0.1, rise = 0.001 }) =>
    (step, g = 1) => {
      const [s, own] = human(step, g)
      put(`hiss ${hertz}`, s, d * 5, gain * own, pan, send, () => {
        const f = svf(() => hertz, q)
        return (t) =>
          f(rnd(), t)[kind] * Math.min(1, t / rise) * Math.exp(-t / d)
      })
    }
  /** A skin that is hit: it starts too high, and falls to its pitch. */
  const skin =
    ({ hertz, falls = 0.4, d, gain, pan = 0, send = 0.2, slap = 0.15 }) =>
    (step, g = 1, m) => {
      const [s, own] = human(step, g)
      const f = m === undefined ? hertz : hz(m)
      put(
        ...[`skin ${f}`, s, d * 6, gain * own, pan, send],
        () => (t) =>
          Math.sin(TAU * f * (t + falls * 0.03 * (1 - Math.exp(-t / 0.03)))) *
            Math.exp(-t / d) +
          0.4 * Math.sin(TAU * f * 1.5 * t) * Math.exp(-t / (d * 0.4)) +
          slap * rnd() * Math.exp(-t / 0.006),
      )
    }

  /** A snare drum with loose wires, that many times as high */
  const rattle =
    (name, high) =>
    (step, g = 1) => {
      const [s, own] = human(step, g)
      put(name, s, 0.45, 0.5 * own, 0.05, 0.35, () => {
        const f = svf(() => 2100 * high, 0.6)
        return (t) => {
          const { hp, bp } = f(rnd(), t)
          const wires = (0.5 * hp + 0.8 * bp) * Math.exp(-t / 0.075)
          const head =
            Math.sin(TAU * 196 * high * t + 2 * (1 - Math.exp(-t / 0.01))) +
            0.6 * Math.sin(TAU * 331 * high * t)
          return wires + 0.7 * head * Math.exp(-t / 0.05)
        }
      })
    }
  /** Those of the band take one note at a time, or many: here all take either. */
  const one =
    (name) =>
    (step, notes, steps, g = 1, pan) => {
      const [s, own] = human(step, 1)
      for (const m of [notes].flat()) borrow(name, s, own, g, m, steps, pan)
    }
  const drum =
    (name, ...how) =>
    (step, g = 1) => {
      const [s, own] = human(step, g)
      borrow(name, s, own, 1, ...how)
    }
  return {
    ...Object.fromEntries(
      Object.keys(VOICES).map((name) => [name, voice(name)]),
    ),
    bass: one("bass"),
    piano: one("piano"),
    bassoon: one("bassoon"),
    pizz: one("pizz"),
    clav: one("clav"),
    rhodes: one("rhodes"),
    brass: one("brass"),
    celesta: bell("celesta", 0.13, 0.35),
    glockenspiel: bell("glockenspiel", 0.1, 0.4),
    musicBox: bell("musicBox", 0.13, -0.35),
    churchBell: bell("churchBell", 0.12, 0),
    kick: drum("kick"),
    snare: drum("snare"),
    hat: drum("hat", false),
    openHat: drum("hat", true),
    shaker: hiss({ hertz: 6500, d: 0.03, gain: 0.3, pan: 0.45, rise: 0.012 }),
    tambourine: hiss({
      ...{ hertz: 8500, q: 1.6, d: 0.05, gain: 0.3, pan: -0.45 },
    }),
    brush: hiss({
      ...{ hertz: 3200, d: 0.09, gain: 0.3, pan: -0.2, rise: 0.02 },
    }),
    clap: hiss({
      hertz: 1500,
      q: 1.3,
      d: 0.06,
      gain: 0.7,
      pan: 0.15,
      send: 0.5,
    }),
    crash: hiss({
      ...{ hertz: 4500, q: 0.5, kind: "hp", d: 0.6, gain: 0.25 },
      ...{ pan: -0.25, send: 0.4 },
    }),
    // A drummer in a small room, a long time ago
    oldKick: skin({ hertz: 58, d: 0.1, gain: 0.95, falls: 1.1, slap: 0.3 }),
    oldSnare: rattle("oldSnare", 1),
    highSnare: rattle("highSnare", 1.28),
    oldHat: hiss({ hertz: 7200, d: 0.028, gain: 0.42, pan: 0.15 }),
    ride: hiss({ hertz: 5600, q: 2.5, d: 0.16, gain: 0.34, pan: 0.25 }),
    /** The needle on a record, for so many steps */
    crackle(s, steps, g = 1) {
      const secs = steps * S16
      put(`crackle ${steps}`, s, secs, 0.2 * g, 0.1, 0, () => {
        const f = svf(() => 2600, 1.5)
        return (t) => {
          const pop = random() < 11 / SR ? 9 * rnd() : 0
          const speck = random() < 60 / SR ? 2 * rnd() : 0
          return f(pop + speck + 0.012 * rnd(), t).bp
        }
      })
    },
    /** A hand on that record, back and forth so many times */
    scratch(s, steps, times = 2, g = 1) {
      const secs = steps * S16
      put(`scratch ${steps} ${times}`, s, secs, 0.35 * g, -0.3, 0.2, () => {
        const speed = (t) => Math.abs(Math.sin((Math.PI * times * t) / secs))
        const [a, b] = [
          svf((t) => 350 + 2300 * speed(t), 4),
          svf((t) => 900 + 3800 * speed(t), 5),
        ]
        return (t) => {
          const x = rnd()
          return (a(x, t).bp + 0.6 * b(x, t).bp) * speed(t) ** 0.7
        }
      })
    },
    /** It gets louder until the step that it is given. */
    swell(s, steps, g = 1) {
      const secs = steps * S16
      put(`swell ${steps}`, s - steps, secs, 0.22 * g, 0.2, 0.5, () => {
        const f = svf((t) => 1500 + (5000 * t) / secs, 0.8)
        return (t) => f(rnd(), t).bp * (t / secs) ** 2.5
      })
    },
    woodblock: skin({ hertz: 820, d: 0.03, gain: 0.35, pan: 0.5, falls: 0.1 }),
    lowBlock: skin({ hertz: 560, d: 0.035, gain: 0.35, pan: -0.5, falls: 0.1 }),
    conga: skin({ hertz: 210, d: 0.11, gain: 0.4, pan: 0.35 }),
    highConga: skin({ hertz: 315, d: 0.08, gain: 0.35, pan: 0.5, slap: 0.3 }),
    dum: skin({ hertz: 92, d: 0.16, gain: 0.6, pan: -0.1, falls: 0.7 }),
    tek: skin({ hertz: 480, d: 0.03, gain: 0.4, pan: 0.3, slap: 0.7 }),
    bigDrum: skin({ hertz: 54, d: 0.35, gain: 0.8, falls: 0.8, send: 0.35 }),
    timpani: skin({ hertz: 80, d: 0.5, gain: 0.5, falls: 0.1, send: 0.5 }),
    tick: skin({ hertz: 2100, d: 0.012, gain: 0.3, pan: 0.6, falls: 0 }),
  }
}

/* Ways to play */

const HITS = { x: 1, o: 0.6, "-": 0.3 }
/** What all parts of a piece are made with */
export const createKit = (play, put) => ({
  play,
  /** A tune that starts at `o`, as notes to `inst` */
  line(inst, o, notes, g = 1, { up = 0, long = 1, pan } = {}) {
    for (const [s, m, l] of notes) play[inst](o + s, m + up, l * long, g, pan)
  },
  /** Chords, held */
  pad(inst, o, list, { low = 55, count = 4, g = 1, long = 1 } = {}) {
    for (const chord of list) {
      const notes = voicing(chord, low, count)
      notes.forEach((m, i) =>
        play[inst](
          ...[o + chord.at, m, chord.steps * long, g],
          count > 1 ? -0.6 + (1.2 * i) / (count - 1) : 0,
        ),
      )
    }
  },
  /** A chord's notes one by one, by their places in `order`: each phrase goes round it */
  arp(inst, o, list, how) {
    const { low = 60, order, every = 1, g = 1, long = 1, pan } = how
    const { at, steps } = list.at(-1)
    const count = Math.max(...order) + 1
    for (let i = 0; i * every < at + steps; i++) {
      const place = order[i % order.length]
      if (place < 0) continue
      const chord = chordIn(list, i * every)
      const loud = g * (i % 4 === 0 ? 1.15 : i % 2 ? 0.8 : 0.95)
      const m = voicing(chord, low, count)[place]
      play[inst](o + i * every, m, every * long, loud, pan)
    }
  },
  /**
   * A bass, by a pattern of [step, which note, length, loudness]. A note is 1, 5, 8 or
   * 3 of the chord, or "<" for a half tone under the bass that comes next.
   */
  low(inst, o, list, pattern, { every = 16, low = 28, g = 1 } = {}) {
    const { at, steps } = list.at(-1)
    const end = at + steps
    for (let from = 0; from < end; from += every)
      for (const [k, which, length, loud = 1] of pattern) {
        const s = from + k
        if (s >= end) continue
        const chord = chordIn(list, s)
        const root = bassOf(chord, low)
        const over = (tone) => root + ((tone - root + 120) % 12)
        const next = list.find((each) => each.at > s) ?? list[0]
        const m = {
          1: root,
          8: root + 12,
          3: over(chord.tones[1]),
          5: over(chord.tones[2]),
          "<": bassOf(next, low) - 1,
        }[which]
        play[inst](o + s, m, length, g * loud)
      }
  },
  /** Chords by a rhythm such as "x..x..o." */
  chop(inst, o, list, rhythm, how = {}) {
    const { low = 60, count = 3, long = 1, g = 1 } = how
    const { at, steps } = list.at(-1)
    const hits = rhythm.replaceAll(" ", "")
    for (let s = 0; s < at + steps; s++) {
      const loud = HITS[hits[s % hits.length]]
      if (loud)
        play[inst](o + s, voicing(chordIn(list, s), low, count), long, g * loud)
    }
  },
  /** A drum by such a rhythm, for so many steps */
  beat(inst, o, steps, rhythm, g = 1, every = 1) {
    const hits = rhythm.replaceAll(" ", "")
    for (let i = 0; i * every < steps; i++) {
      const loud = HITS[hits[i % hits.length]]
      if (loud) play[inst](o + i * every, g * loud)
    }
  },
  /**
   * A second voice made of what gives each chord its colour. It moves as little as it
   * can, but does move.
   */
  inner(inst, o, list, { from = 64, g = 1, long = 1, up = 0 } = {}) {
    let last = from
    for (const chord of list) {
      const { tones, at, steps } = chord
      const wanted = [tones[1], tones[3] ?? tones[2]]
      const near = [1, -1, 2, -2, 0, 3, -3, 4, -4, 5, -5, 6]
        .map((by) => last + by)
        .filter((m) => wanted.includes(((m % 12) + 12) % 12))
        .filter((m) => Math.abs(m - from) <= 9)
      last = near[0] ?? last
      play[inst](o + at, last + up, steps * long, g)
    }
  },
  /**
   * A fragment again and again, every so many steps from one step until another, and as
   * loud as `grow` says at both ends of that. Lengths that don't fit into each other
   * have several of them drift apart.
   */
  loop(inst, [from, until], notes, every, how = {}) {
    const { grow = [1, 1], up = 0, pan, long = 1 } = how
    for (let o = from; o < until; o += every)
      for (const [s, m, l] of notes) {
        if (o + s >= until) continue
        const share = (o + s - from) / (until - from)
        const g = grow[0] + (grow[1] - grow[0]) * share
        play[inst](o + s, m + up, l * long, g, pan)
      }
  },
  /** A sound that was made elsewhere, as samples */
  sample(name, s, samples, g = 1, pan = 0, send = 0.2) {
    const secs = samples.length / SR
    put(name, s, secs, g, pan, send, () => (_, i) => samples[i] ?? 0)
  },
  /** Louder and louder on one drum, up to the step `o` */
  roll(inst, o, steps, g = 1, every = 1) {
    for (let k = 0; k < steps; k += every)
      play[inst](o - steps + k, g * (0.15 + 0.85 * (k / steps) ** 1.5))
  },
})

/**
 * What a drummer plays in each bar, as `beat` has it: the first two are the same, and then
 * they lose their place on purpose.
 */
const BREAK = [
  ["x.x.......xx....", "....x..-.-..x..-"],
  ["x.x.......xx....", "....x..-.-..x..-"],
  ["x.x.......x.....", "....x..-.-....x."],
  ["..xx......x.....", ".-..x..-.-....x."],
]
/**
 * Such a break for so many bars, with a hurried end if it `rushes`. Its `pattern` has the
 * kick and the snare of each of four bars.
 */
export const playBreak = ({ play, beat }, o, bars, how = {}) => {
  const { cymbal = "oldHat", rushes = true, g = 1, pattern = BREAK } = how
  for (let bar = 0; bar < bars; bar++) {
    const from = o + bar * 16
    const [kick, snare] = pattern[bar % 4]
    const isLast = rushes && bar === bars - 1
    const steps = isLast ? 8 : 16
    beat("oldKick", from, steps, kick, g)
    beat("oldSnare", from, steps, snare, g)
    beat(cymbal, from, 16, "x.o.x.o-", 0.8 * g)
    if (!isLast) continue
    // The sampler gets stuck on the snare, and lets go higher up.
    for (let i = 0; i < 4; i++) play.oldSnare(from + 8 + i, g * (0.5 + i * 0.1))
    for (let i = 0; i < 8; i++)
      play.highSnare(from + 12 + i / 2, g * (0.4 + i * 0.07))
  }
}

/** What an old sampler does to a sound: louder than it can take, and too few samples */
export const roughen = (x, much) => {
  const loud = x.reduce((most, v) => Math.max(most, Math.abs(v)), 0)
  const every = 1 + much
  let [kept, next] = [0, 0]
  for (let i = 0; i < x.length; i++) {
    if (i >= next) {
      kept = Math.round(Math.tanh((x[i] / loud) * (1 + 3 * much)) * 512) / 512
      next += every
    }
    x[i] = kept * loud
  }
}

/** How loud others are while this is heard: less at each hit, and back at once after it */
const roomFor = ([left, right], share) => {
  const back = Math.exp(-1 / (0.07 * SR))
  const soft = 1 - Math.exp(-1 / (0.003 * SR))
  let [held, eased, most] = [0, 0, 0]
  const room = left.map((l, i) => {
    held = Math.max(Math.abs(l + right[i]), held * back)
    eased += soft * (held - eased)
    most = Math.max(most, eased)
    return eased
  })
  return room.map((v) => 1 - share * Math.min(1, (1.6 * v) / most))
}

/* The mixer */

/** How loud each tenth of a second is to an ear: ITU-R BS.1770 */
const blocksOf = ([left, right]) => {
  const size = Math.round(SR / 10)
  const blocks = new Float64Array(Math.ceil(left.length / size))
  for (const side of [left, right]) {
    let [a1, a2, b1, b2] = [0, 0, 0, 0]
    for (let i = 0; i < side.length; i++) {
      const w = side[i] + 1.69065929318241 * a1 - 0.73248077421585 * a2
      const y =
        1.53512485958697 * w - 2.69169618940638 * a1 + 1.19839281085285 * a2
      a2 = a1
      a1 = w
      const u = y + 1.99004745483398 * b1 - 0.99007225036621 * b2
      const z = u - 2 * b1 + b2
      b2 = b1
      b1 = u
      blocks[Math.floor(i / size)] += (z * z) / size
    }
  }
  return blocks
}
/** In LUFS, of where it plays: the silence between doesn't count. */
export const loudnessOf = (stereo) => {
  const blocks = blocksOf(stereo).filter((each) => each > 1e-7)
  if (blocks.length === 0) return -Infinity
  const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length
  const gated = blocks.filter((each) => each > mean(blocks) / 10)
  return -0.691 + 10 * Math.log10(mean(gated))
}

const LINES = [1553, 1871, 2137, 2399, 2707, 3011, 3299, 3607]
/** A hall that goes on for so many seconds, and round with the loop */
export const hallOf = (x, seconds) => {
  const n = x.length
  const lines = LINES.map((length) => new Float64Array(length))
  const keep = LINES.map((length) => 10 ** ((-3 * length) / SR / seconds))
  const soft = new Float64Array(8)
  const heard = new Float64Array(8)
  const out = [new Float64Array(n), new Float64Array(n)]
  const lead = Math.min(n, Math.round(seconds * 1.5 * SR))
  const wait = Math.round(0.018 * SR)
  for (let i = -lead; i < n; i++) {
    let sum = 0
    for (let k = 0; k < 8; k++) {
      const line = lines[k]
      const at = (i + lead) % line.length
      soft[k] += 0.55 * (line[at] - soft[k])
      heard[k] = soft[k] * keep[k]
      sum += heard[k]
    }
    const into = x[(i - wait + 2 * n) % n]
    for (let k = 0; k < 8; k++)
      lines[k][(i + lead) % lines[k].length] = into + heard[k] - sum / 4
    if (i >= 0) {
      out[0][i] = 0.35 * (heard[0] - heard[2] + heard[4] - heard[6])
      out[1][i] = 0.35 * (heard[1] - heard[3] + heard[5] - heard[7])
    }
  }
  return out
}

/** Takes away what is under so many hertz, so that only the bass is low. */
export const cutUnder = (x, hertz) => {
  const share = 1 - Math.exp((-TAU * hertz) / SR)
  let [a, b] = [0, 0]
  for (let i = 0; i < x.length; i++) {
    a += share * (x[i] - a)
    const once = x[i] - a
    b += share * (once - b)
    x[i] = once - b
  }
}

/** So many of each note are made. */
const VARIANTS = 3
/** Instruments of the band that take no length, and those that take many notes */
const ONLY_PITCH = ["pizz"]
const CHORDAL = ["clav", "rhodes", "brass"]

/**
 * Has one of the band play, `own` times as loud. `asked` is the list that the band tells its
 * notes to, for them to go to `put`.
 */
export const borrowerOf =
  (band, asked, put) =>
  (name, step, own, g, ...how) => {
    asked.length = 0
    if (ONLY_PITCH.includes(name)) band[name](0, how[0], g, how[2])
    else if (CHORDAL.includes(name)) band[name](0, [how[0]], how[1], g)
    else if (name === "piano") band.piano(0, how[0], how[1], g, how[2])
    else if (how[1] !== undefined) band[name](0, how[0], how[1], g)
    else band[name](0, g, ...how)
    const key = `${name} ${how.slice(0, 2).join()} ${name === "bass" ? g : ""}`
    asked.forEach(({ secs, gain, pan, send, f }, i) => {
      const side = CHORDAL.includes(name) ? (how[2] ?? pan) : pan
      put(`${key} ${i}`, step, secs, gain * own, side, send, () => f)
    })
  }

/** Fuller below so many hertz and softer above, as the rest of the game's music is */
const TONE = { low: 130, fuller: 1.35, high: 3000, softer: 0.66 }
export const warm = (x) => {
  const { low, fuller, high, softer } = TONE
  const [slow, fast] = [low, high].map((f) => 1 - Math.exp((-TAU * f) / SR))
  let [a, b] = [0, 0]
  for (let i = -SR; i < x.length; i++) {
    const v = x[i < 0 ? ((i % x.length) + x.length) % x.length : i]
    a += slow * (v - a)
    b += fast * (v - b)
    if (i >= 0) x[i] = fuller * a + (b - a) + softer * (v - b)
  }
}

const LOUDNESS = -16
const PEAK = 0.89

/**
 * Plays a piece, as left and right, and tells in which phrases each of its layers is
 * heard. A layer has a `level` in decibels under the loudest, `hall` for how much of it
 * goes there, `cut` for the hertz that it has nothing under, and `rough` for how badly an
 * old sampler treats it, up to 3. One that `leads` has all after it give way to it, by up
 * to that share. With seconds in which it `rings` it is no loop, but ends once.
 */
export const perform = (piece, only, rings = 0) => {
  const { bpm, steps, phrase, hall = 1.8, layers } = piece
  const { swing = 0, sway = () => 0 } = piece
  let seed = 11
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
  /** What one of the band was asked for last */
  const asked = []
  const band = createBand({ bpm, bars: 1, onNote: (note) => asked.push(note) })
  const N = Math.round((steps * band.S16 + rings) * SR)
  const secondsAt = (step) =>
    (step + (Math.floor(step) % 2 ? swing : 0)) * band.S16 + sway(step)

  /** The layer that is being played, and in which phrases it is heard */
  let dry, wet, heard
  /** Notes that were made before. There are a few of each, for no two in a row to be the same. */
  const made = new Map()
  const put = (key, step, secs, gain, pan, send, make) => {
    if (!(step >= 0 && step < steps + 1)) throw new Error(`${key} at ${step}`)
    heard.add(Math.floor(Math.min(step, steps - 1) / phrase))
    const known = made.get(key) ?? { notes: [], next: 0 }
    made.set(key, known)
    const n = Math.round(secs * SR)
    const which = known.next++ % VARIANTS
    if (!known.notes[which]) {
      const f = make()
      known.notes[which] = Float32Array.from(
        { length: n },
        (_, i) => f(i / SR, i) * Math.min(1, (n - i) / 200),
      )
    }
    const note = known.notes[which]
    const from = Math.round(secondsAt(step) * SR)
    const left = gain * Math.cos(((pan + 1) * Math.PI) / 4)
    const right = gain * Math.sin(((pan + 1) * Math.PI) / 4)
    // What still rings at the end goes round to the start, for no seam to be heard.
    for (
      let i = 0, k = from % N;
      i < note.length;
      i++, k = k + 1 === N ? 0 : k + 1
    ) {
      dry[0][k] += note[i] * left
      dry[1][k] += note[i] * right
      wet[k] += note[i] * gain * send
    }
  }
  const borrow = borrowerOf(band, asked, put)
  const kit = createKit(createOrchestra({ band, put, borrow, random }), put)
  const mix = [new Float64Array(N), new Float64Array(N)]
  const sent = new Float64Array(N)
  const score = []
  /** What is left of the others at each moment, once a layer leads */
  let room = null
  for (const [name, layer] of Object.entries(layers(kit))) {
    if (only && !only.includes(name)) continue
    const { level, hall: share = 0.25, cut = 140, rough, leads, play } = layer
    dry = [new Float64Array(N), new Float64Array(N)]
    wet = new Float64Array(N)
    heard = new Set()
    play()
    made.clear()
    if (cut) for (const x of [...dry, wet]) cutUnder(x, cut)
    if (rough) for (const x of dry) roughen(x, rough)
    const gain = 10 ** ((-20 + level - loudnessOf(dry)) / 20)
    if (!Number.isFinite(gain)) throw new Error(`Nothing is heard of ${name}`)
    for (let i = 0; i < N; i++) {
      const loud = room ? gain * room[i] : gain
      mix[0][i] += dry[0][i] * loud
      mix[1][i] += dry[1][i] * loud
      sent[i] += wet[i] * loud * 3 * share
    }
    if (leads) room = roomFor(dry, leads)
    score.push({ name, phrases: [...heard].sort((a, b) => a - b) })
  }
  const echo = hallOf(sent, hall)
  // All of it leans back a little when it is loud, slowly, and round with the loop.
  let held = 0
  const slow = 1 - Math.exp(-1 / (0.25 * SR))
  const drive = 10 ** ((LOUDNESS + 1 - loudnessOf(mix)) / 20)
  for (let i = -SR; i < N; i++) {
    const k = (i + N) % N
    const [l, r] = [0, 1].map((c) => (mix[c][k] + echo[c][k]) * drive)
    held += slow * ((l * l + r * r) / 2 - held)
    if (i < 0) continue
    const over = Math.max(1, Math.sqrt(held) / 0.13)
    echo[0][i] = l * over ** -0.35
    echo[1][i] = r * over ** -0.35
  }
  echo.forEach(warm)
  const gain = 10 ** ((LOUDNESS - loudnessOf(echo)) / 20)
  const bent = echo.map((x) =>
    x.map((v) => PEAK * Math.tanh((v * gain) / PEAK)),
  )
  return { mix: bent, score, seconds: N / SR }
}
