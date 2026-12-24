/*
 * Grieg's Mountain King in the sound of the later days: he comes up from the cellar over a
 * dusty break, a little faster with every step, until all of the strings are after him.
 */
import { chords, playBreak, tune } from "../orchestra.mjs"

/** Steps in a round of four bars */
const P = 64
const DARK = chords("Em:16 F#7:8 F7:8 Em:16 G6:8 Bm7:8", P)
const HIGH = chords("B7:16 Baug:8 B7:8 B7:16 Baug:8 B7:8", P)
const CREEPS = tune(
  `E4:2 F#4:2 G4:2 A4:2 B4:2 G4:2 B4:4 | A#4:2 F#4:2 A#4:4 A4:2 F4:2 A4:4
   E4:2 F#4:2 G4:2 A4:2 B4:2 G4:2 B4:2 E5:2 | D5:2 B4:2 G4:2 B4:2 D5:8`,
  P,
)
const UP =
  "B4:2 C#5:2 D#5:2 E5:2 F#5:2 D#5:2 F#5:4 G5:2 D#5:2 G5:4 F#5:2 D#5:2 F#5:4"
const CLIMBS = tune(`${UP} ${UP}`, P)
// Ours: somebody who has seen him
const LONG_DARK = tune("G5:12 E5:4 | F#5:8 A5:8 | G5:12 B5:4 | D6:8 B5:8", P)
const LONG_HIGH = tune("D#5:12 F#5:4 | G5:8 F#5:8 | B5:12 A5:4 | G5:8 F#5:8", P)
const [A, B] = [
  { list: DARK, notes: CREEPS, long: LONG_DARK },
  { list: HIGH, notes: CLIMBS, long: LONG_HIGH },
]
const FORM = [A, A, B, A, A, A, B, A, B, B, A, A]
const END = FORM.length * P
const BPM = 90
/** It begins slower than that by so much, and ends faster by as much. */
const HURRIES = 0.16

export default {
  title: "Mountain King, Dusty",
  after: "Grieg: In the Hall of the Mountain King",
  about:
    "A sketch for the first day. He creeps in over a slow break and gets faster and fuller all the way.",
  ...{ bpm: BPM, steps: END, phrase: P, swing: 0.12, hall: 2.4 },
  sway: (step) => ((HURRIES * step * (END - step)) / END) * (15 / BPM),
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner, roll } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    const from = (first) => FORM.map((_, i) => i).filter((i) => i >= first)
    /** All but the breath before the end */
    const DRUMS = [2, 3, 4, 5, 6, 8, 9, 10, 11]
    return {
      "the break": {
        ...{ level: 2, leads: 0.5, cut: 35, rough: 1.6, hall: 0.12 },
        play: () =>
          on(DRUMS, (o, _, i) =>
            playBreak(kit, o, 4, {
              cymbal: i < 5 ? "oldHat" : "ride",
              rushes: [3, 6, 9, 11].includes(i),
            }),
          ),
      },
      "plucked basses, creeping": {
        ...{ level: -2, cut: 50, hall: 0.35 },
        play: () =>
          on([0, 1, 2, 3, 4, 7], (o, { notes }) =>
            line("pizz", o, notes, 1.2, { up: -12, pan: 0 }),
          ),
      },
      "bassoon, creeping": {
        ...{ level: -4, rough: 0.7, hall: 0.35 },
        play: () =>
          on([1, 2, 3, 5, 7], (o, { notes }) => line("bassoon", o, notes, 1)),
      },
      "piano off the record": {
        ...{ level: -7, rough: 1.2, hall: 0.3 },
        play: () =>
          on(from(2), (o, { list }) =>
            chop("piano", o, list, "x...o...x...o...", {
              low: 52,
              count: 3,
              long: 3.4,
            }),
          ),
      },
      "cellos, creeping": {
        ...{ level: -4, hall: 0.35, cut: 60 },
        play: () =>
          on([3, 4, 5, 6, 8, 9, 10, 11], (o, { notes }) =>
            line("celliShort", o, notes, 1, { up: -12, pan: 0.2 }),
          ),
      },
      "violas, creeping": {
        ...{ level: -5, hall: 0.35 },
        play: () =>
          on([5, 6, 8, 9, 10, 11], (o, { notes }) =>
            line("violasShort", o, notes, 1, { pan: -0.2 }),
          ),
      },
      "violins, creeping": {
        ...{ level: -3, hall: 0.4 },
        play: () => {
          on([6, 8, 9, 10, 11], (o, { notes }) =>
            line("violinsShort", o, notes, 1, { up: 12, pan: -0.4 }),
          )
          on([10, 11], (o, { notes }) =>
            line("violinsShort", o, notes, 0.7, { up: 24, pan: 0.4 }),
          )
        },
      },
      "violins adrift": {
        ...{ level: -10, hall: 0.6 },
        play: () =>
          on([4, 5, 6, 8, 9, 10, 11], (o, { list }) =>
            arp("violinsShort", o, list, {
              low: 71,
              order: [2, 0, 1, -1, 0],
              pan: 0.6,
            }),
          ),
      },
      "one violin": {
        ...{ level: -2, hall: 0.8 },
        play: () =>
          on([4, 5, 7], (o, { long }) =>
            line("solo", o, long, 1, { pan: -0.1 }),
          ),
      },
      "all the violins": {
        ...{ level: -3, hall: 0.7 },
        play: () =>
          on([8, 9, 10, 11], (o, { long }) =>
            line("violins", o, long, 1, { up: 0, pan: 0.2 }),
          ),
      },
      "violas, held": {
        ...{ level: -9, hall: 0.6 },
        play: () =>
          on([3, 4, 5, 6, 7, 8, 9, 10, 11], (o, { list }) =>
            pad("violas", o, list, { low: 56, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -7, hall: 0.5 },
        play: () =>
          on([5, 6, 8, 9, 10, 11], (o, { list }) =>
            inner("celli", o, list, { from: 53 }),
          ),
      },
      bass: {
        ...{ level: -2, cut: 28, hall: 0 },
        play: () =>
          on(DRUMS, (o, { list }) => {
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
      "brass, coming nearer": {
        ...{ level: -8, rough: 0.6, hall: 0.5 },
        play: () => {
          on([6, 8, 9], (o, { list }) =>
            chop("brass", o, list, "..............x. ..............xx", {
              low: 52,
              count: 4,
              long: 2,
            }),
          )
          on([10, 11], (o, { notes }) => line("horn", o, notes, 1, { up: -12 }))
        },
      },
      ghosts: {
        ...{ level: -9, hall: 1 },
        play: () =>
          on([0, 7, 9, 10, 11], (o, { list }) =>
            pad("choir", o, list, { low: 57, count: 3 }),
          ),
      },
      "drums, scratches and cymbals": {
        ...{ level: -10, cut: 28, hall: 0.7 },
        play: () => {
          on([0, 4, 7], (o) => play.bigDrum(o, 0.9))
          for (const i of [2, 5, 8]) play.scratch(i * P - 4, 4, 2)
          for (const i of [8, 10]) {
            roll("timpani", i * P, 16, 0.8)
            play.crash(i * P, 0.8)
          }
          on([10, 11], (o) => beat("tambourine", o, P, "x-o-x-o-"))
        },
      },
    }
  },
}
