/*
 * Makes the music of the morning after the first day: Grieg's "Morning Mood", hungover,
 * over a dusty break of six with the snores of children in it, until the sun is up and
 * they are out of the door:
 *
 *   node scripts/make-morning-mood.mjs
 *
 * It needs ffmpeg with LAME, as a recording is ten times as big otherwise: FFMPEG says
 * where it is, if it isn't in the PATH. It writes to assets/music:
 *
 * - asleep.mp3, groove.mp3 and awake.mp3: one after the other they are the whole piece, and
 *   the groove can go round for as long as the children sleep. Each fades out over the
 *   first moment of the next, which fades in as fast.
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
import { SR } from "./band.mjs"
import { chords, moved, perform, stretched, tune } from "./orchestra.mjs"
import { SLEEPERS, snore } from "./snore.mjs"

/** An eighth note in seconds, and so many of them are in a bar: two steps each */
const EIGHTH = 0.46
const BAR = 6
const at = (bar) => bar * BAR
/** The first step of a bar */
const o = (bar) => 2 * at(bar)
/**
 * The bars at which something else begins: the tune, the bassoon and the drums, the king
 * and his silence, the lazy groove in three rounds, the children wake, the sun is up, and
 * the door slams. The children need no longer than one round of the sun to be gone.
 */
const [A, B, SCARE, C, D, E, BUILD, SUN, SLAM] = [
  2, 6, 10, 14, 18, 22, 26, 28, 32,
]

/* What is played */

/** Steps in a round of four bars */
const P = o(4)
const KNOWN = stretched(
  tune(
    `B4:1 G#4:1 F#4:1 E4:1 F#4:1 G#4:1 | B4:1 G#4:1 F#4:1 E4:1 F#4:0.5 G#4:0.5 F#4:0.5 G#4:0.5
     B4:1 G#4:1 B4:1 C#5:1 G#4:1 C#5:1 | B4:1 G#4:1 F#4:1 E4:3`,
    at(4),
  ),
  2,
)
// The last time it climbs, to a note that wants to go home
const CLIMB = stretched(
  tune(
    `B4:1 G#4:1 F#4:1 E4:1 F#4:1 G#4:1 | B4:1 G#4:1 F#4:1 E4:1 F#4:0.5 G#4:0.5 F#4:0.5 G#4:0.5
     B4:1 C#5:1 E5:1 F#5:1 G#5:1 B5:1 | D#6:6`,
    at(4),
  ),
  2,
)
// Ours, for who has had too much of the first day
const LONG = tune("G#5:10 E5:2 | C#5:8 E5:4 | A5:8 G#5:4 | F#5:8 D#5:4", P)
const HEAVY_LONG = tune("E5:10 G#5:2 | C#5:8 E5:4 | A5:12 | G#5:8 B5:4", P)
const KING = tune("E3:1 F#3:1 G3:1 A3:1 B3:1 G3:1 B3:1", 7)

const SLEEPY = "Eadd9:12 C#m7:12 Amaj7:12 B7sus:12"
const HEAVY = "C#m7:12 A6:12 F#m7:12 G#m7:12"
/** The chords from a bar on */
const LISTS = [
  [0, "Eadd9:12 C#m7:12"],
  ...[A, B].map((bar) => [bar, SLEEPY]),
  ...[C, E].map((bar) => [bar, SLEEPY]),
  [D, HEAVY],
  [BUILD, "Amaj7:12 B7sus:12"],
  [SUN, "Eadd9:12 C#m7:12 Amaj7:12 B7:12"],
]
  .map(([bar, names]) => [bar, chords(names)])
  .toSorted(([one], [other]) => one - other)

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
  KING.map(([step]) => from + step),
)

/** Before the king comes again they twitch, and not from then on. */
const isBeforeKings = (step) =>
  (step < KINGS[0][0] || step >= at(C)) && step < KINGS[1][0]
/** The notes of the tune, and from the groove on also the beats between them. */
const NOTES = [
  ...new Set([
    ...[A, B, C, D, E].flatMap((bar) =>
      KNOWN.map(([step]) => at(bar) + step / 2),
    ),
    ...Array.from({ length: at(BUILD - C) }, (_, i) => at(C) + i),
  ]),
]
  .filter(isBeforeKings)
  .toSorted((one, other) => one - other)
/** The bars with the whole break, and its kick and snare in them */
const DRUMMED = [
  ...SNORING.filter((bar) => bar >= B && bar < SCARE),
  ...SNORING.filter((bar) => bar >= C),
]
const THUMPS = DRUMMED.map(at)
  .flatMap((step) => [step, step + 3])
  .filter(isBeforeKings)

const PIECE = {
  ...{ bpm: 15 / (EIGHTH / 2), steps: o(SLAM), phrase: P, hall: 2.8 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner, sample, roll } = kit
    /** At the first step of all chords from one of these bars on */
    const on = (bars, f) =>
      LISTS.filter(([bar]) => bars.includes(bar)).forEach(([bar, list]) =>
        f(o(bar), list, bar),
      )
    const sleeper = (name, steps, pan) => {
      const samples = snore(SLEEPERS[name])
      return () => {
        for (const step of steps) {
          const g = step === ALONE ? 6 : step < at(A) ? 1.3 : 1
          sample(name, 2 * step, samples, g, pan)
        }
      }
    }
    const [low1, middle, high] = SNORES
    return {
      "the break": {
        ...{ level: 1, leads: 0.4, cut: 35, rough: 1.6, hall: 0.15 },
        play: () => {
          for (const bar of [
            ...DRUMMED,
            BUILD,
            BUILD + 1,
            SUN,
            SUN + 1,
            SUN + 2,
          ]) {
            const isOdd = bar % 2 === 1
            beat("oldKick", o(bar), 12, isOdd ? "x....x...o.." : "x....o..x...")
            beat(
              "oldSnare",
              o(bar),
              12,
              isOdd ? "...-..x..-.-" : "......x...-.",
            )
            beat(bar < SUN ? "oldHat" : "ride", o(bar), 12, "x.o.x.o.x.o.", 0.8)
          }
          for (const bar of [SCARE, D, E])
            roll("highSnare", o(bar), 3, 0.8, 0.5)
          roll("oldSnare", o(SUN), 12, 0.8)
          // The last bar is all drums, for the door to be the end of them.
          beat("oldKick", o(SLAM - 1), 12, "x.....x.....")
          roll("highSnare", o(SLAM), 12, 1, 0.5)
        },
      },
      "child 1, deep": {
        ...{ level: -6, hall: 0.3 },
        play: sleeper("snuffler", low1, -0.4),
      },
      "child 2, honking": {
        ...{ level: -8, hall: 0.3 },
        play: sleeper("honk", middle, 0.35),
      },
      "child 3, whistling": {
        ...{ level: -10, hall: 0.4 },
        play: sleeper("whistler", high, 0.7),
      },
      rhodes: {
        ...{ level: -3, rough: 0.8, hall: 0.4 },
        play: () =>
          on([A, C], (s) => line("rhodes", s, KNOWN, 1, { long: 1.3 })),
      },
      "piano off the record": {
        ...{ level: -6, rough: 1.2, hall: 0.35 },
        play: () =>
          on([0, A, B, C, D, E, BUILD, SUN], (s, list) =>
            chop("piano", s, list, "x...o...o...", {
              low: 54,
              count: 3,
              long: 3.6,
            }),
          ),
      },
      bassoon: {
        ...{ level: -4, hall: 0.4 },
        play: () =>
          on([B, D], (s) =>
            line("bassoon", s, KNOWN, 1, { up: -12, pan: -0.15 }),
          ),
      },
      "the king, on tiptoe": {
        ...{ level: -3, hall: 0.6 },
        play: () => {
          KING.forEach(([, m], i) => {
            play.pizz(2 * KINGS[0][i], m, 2, 1 + i * 0.05, 0.1)
            // Again, nearer, with the band looking the other way
            play.pizz(2 * KINGS[1][i], m + 12, 2, 1.1, 0.5)
            play.pizz(2 * KINGS[1][i], m, 2, 1.1, -0.3)
          })
        },
      },
      "one violin": {
        ...{ level: -1, hall: 0.8 },
        play: () => {
          on([C], (s) => line("solo", s, LONG, 1, { pan: -0.1 }))
          on([D], (s) => line("solo", s, HEAVY_LONG, 1, { pan: -0.1 }))
        },
      },
      "all the violins": {
        ...{ level: -1, hall: 0.7 },
        play: () => {
          on([E], (s) =>
            line("violins", s, KNOWN.slice(0, 18), 0.7, { up: 12, pan: -0.2 }),
          )
          on([SUN], (s) => {
            line("violins", s, moved(CLIMB, 12), 1, { pan: -0.2 })
            line("violins", s, CLIMB, 0.9, { pan: 0.3 })
          })
        },
      },
      "up from the dark": {
        ...{ level: -6, hall: 0.6 },
        play: () =>
          [
            "B3",
            "C#4",
            "E4",
            "F#4",
            "G#4",
            "A4",
            "B4",
            "C#5",
            "E5",
            "F#5",
            "A5",
            "B5",
          ].forEach((name, i) =>
            line(
              "violinsShort",
              o(BUILD) + 2 * i,
              tune(`${name}:2`),
              0.5 + i * 0.07,
              { pan: 0.4 },
            ),
          ),
      },
      "violins adrift": {
        ...{ level: -11, hall: 0.7 },
        play: () =>
          on([D, E, BUILD, SUN], (s, list) =>
            arp("violinsShort", s, list, {
              low: 71,
              order: [2, 0, 1, -1, 0],
              pan: 0.6,
            }),
          ),
      },
      "violas, held": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([B, C, D, E, BUILD, SUN], (s, list) =>
            pad("violas", s, list, { low: 56, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([C, D, E, BUILD, SUN], (s, list) =>
            inner("celli", s, list, { from: 53 }),
          ),
      },
      bass: {
        ...{ level: -2, cut: 28, hall: 0 },
        play: () =>
          on([B, C, D, E, BUILD, SUN], (s, list) => {
            const how = { every: 12, low: 28 }
            low(
              "bass",
              s,
              list,
              [
                [0, 1, 4],
                [5, 8, 1, 0.6],
                [8, 5, 3, 0.8],
                [11, "<", 1, 0.5],
              ],
              how,
            )
            low(
              "sub",
              s,
              list,
              [
                [0, 1, 7, 0.5],
                [8, 5, 4, 0.4],
              ],
              how,
            )
          }),
      },
      "sun through the blinds": {
        ...{ level: -12, hall: 1 },
        play: () =>
          on([0, A, C, E, BUILD, SUN], (s, list) =>
            arp("celesta", s, list, {
              low: 76,
              order: [0, -1, 2, -1, -1, 1, -1],
              pan: 0.5,
            }),
          ),
      },
      ghosts: {
        ...{ level: -10, hall: 1 },
        play: () =>
          on([D, BUILD, SUN], (s, list) =>
            pad("choir", s, list, { low: 59, count: 3 }),
          ),
      },
      "scratches and cymbals": {
        ...{ level: -13, hall: 0.5 },
        play: () => {
          play.scratch(o(B) - 3, 3, 2)
          play.scratch(o(C) - 3, 3, 2)
          play.scratch(o(SCARE), 4, 1, 1.2)
          play.swell(o(SUN), 12)
          play.crash(o(SUN))
        },
      },
    }
  },
}

/** From which bar on each is, and until which. */
const PIECES = {
  asleep: { from: 0, until: D },
  groove: { from: D, until: E },
  awake: { from: E, until: SLAM },
}
/** One goes over into the next in so many seconds, and the last one is cut off as fast. */
const GONE = 0.012
/** What still rings is no part of it, but mustn't go round to the start. */
const RINGS = 5

const { mix } = perform(PIECE, undefined, RINGS)
/** How loud it is before the sun comes up, which is over the bars before SUN */
const DIM = 0.72
const [DAWN, DAY] = [BUILD, SUN].map((bar) => at(bar) * EIGHTH * SR)
const lightAt = (i) =>
  DIM + (1 - DIM) * Math.min(1, Math.max(0, (i - DAWN) / (DAY - DAWN)))
/** A part of it. With the one before still fading out, it is as if it was never cut. */
const cut = ({ from, until }) => {
  const [start, end] = [from, until].map((bar) =>
    Math.round(at(bar) * EIGHTH * SR),
  )
  const fade = Math.round(GONE * SR)
  const length = end - start + fade
  return mix.map((x) =>
    Float64Array.from(
      { length },
      (_, i) =>
        x[start + i] *
        lightAt(start + i) *
        Math.min(1, (length - i) / fade, from ? i / fade : 1),
    ),
  )
}

const folder = new URL("../assets/music/", import.meta.url)
const write = (name, [left, right]) => {
  const samples = new Float32Array(2 * left.length)
  left.forEach((v, i) => samples.set([v, right[i]], 2 * i))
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
    .map((step) => Number(((step - at(from)) * EIGHTH).toFixed(3)))

const seconds = {}
const heard = {}
for (const [name, piece] of Object.entries(PIECES)) {
  write(name, cut(piece))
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
