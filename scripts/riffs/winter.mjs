/*
 * The beginning of Vivaldi's Winter: the same cold note again and again, and another on
 * top of it, and another. Then it goes round and round through every chord there is.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
const FROST = chords("Fm:32 Gm7b5/F:32 Edim7:32 Fm:32", P)
const ROUND = chords(
  "Fm:16 Bbm7:16 Eb7:16 Abmaj7:16 Dbmaj7:16 Gm7b5:16 C7:16 Fm:16",
  P,
)
const FORM = [FROST, FROST, ROUND, ROUND, ROUND, ROUND, FROST]
// Ours, over the round
const LONG = tune(
  `C5:12 Ab4:4 | Db5:12 F5:4 | G5:12 Eb5:4 | C5:8 Eb5:8
   F5:12 Ab5:4 | G5:8 Bb4:8 | E5:10 G5:6 | F5:16`,
  P,
)

export default {
  title: "Winter, Night Shift",
  after: "Vivaldi: Winter, first movement",
  about:
    "One freezing note, then another on top, until the whole orchestra shivers. For the small hours.",
  ...{ bpm: 92, steps: FORM.length * P, phrase: P, hall: 2.8 },
  layers({ play, line, pad, arp, low, chop, inner, roll }) {
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    /** The note of each chord that comes `place`th, stamped on the eighths */
    const stamp = (inst, rounds, from, order, pan) =>
      on(rounds, (o, list) =>
        arp(inst, o, list, { low: from, order, every: 2, long: 0.8, pan }),
      )
    return {
      "cellos, stamping": {
        ...{ level: -4, hall: 0.4, cut: 60 },
        play: () =>
          on([0, 1, 2, 3, 5, 6], (o, list) =>
            low(
              "celliShort",
              o,
              list,
              [
                [0, 1, 2],
                [2, 1, 2, 0.6],
                [4, 1, 2, 0.75],
                [6, 1, 2, 0.6],
              ],
              { every: 8, low: 41 },
            ),
          ),
      },
      "violas, stamping": {
        ...{ level: -6, hall: 0.4 },
        play: () => {
          arp("violasShort", P / 2, chords("Edim7:32 Fm:32", 64), {
            low: 55,
            order: [0],
            every: 2,
            long: 0.8,
            pan: 0.25,
          })
          stamp("violasShort", [1, 2, 3, 5, 6], 55, [0], 0.25)
        },
      },
      "second violins, stamping": {
        ...{ level: -6, hall: 0.4 },
        play: () => stamp("violinsShort", [1, 2, 3, 5], 62, [1], 0.45),
      },
      "first violins, shivering": {
        ...{ level: -6, hall: 0.4 },
        play: () => {
          arp("violinsShort", 1.5 * P, chords("Edim7:32 Fm:32", 64), {
            low: 70,
            order: [0],
            pan: -0.45,
          })
          on([3, 5], (o, list) =>
            arp("violinsShort", o, list, {
              low: 70,
              order: [0, 0, 0, 0, 1, 1, 1, 1],
              pan: -0.45,
            }),
          )
        },
      },
      "cold wind": {
        ...{ level: -9, hall: 0.6 },
        // Three against four, quicker than anybody's teeth
        play: () =>
          on([3, 4, 5], (o, list) =>
            arp("violinsShort", o, list, {
              low: 77,
              order: [3, 2, 1, 0, 1, 2],
              pan: 0.6,
              g: 0.7,
            }),
          ),
      },
      "violins, high and slow": {
        ...{ level: 0, hall: 0.7 },
        play: () => {
          on([3, 5], (o) => line("violins", o, LONG, 1, { pan: -0.2 }))
          on([5], (o) => line("violins", o, LONG, 0.7, { up: 12, pan: 0.25 }))
        },
      },
      "one violin alone": {
        ...{ level: -2, hall: 0.9 },
        play: () =>
          on([4], (o) => line("solo", o, LONG, 1, { up: 12, pan: -0.1 })),
      },
      "violas, held": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5], (o, list) =>
            pad("violas", o, list, { low: 56, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -4, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5], (o, list) => inner("celli", o, list, { from: 53 })),
      },
      basses: {
        ...{ level: -5, hall: 0.3, cut: 28 },
        play: () =>
          on([1, 2, 3, 4, 5, 6], (o, list) =>
            low("basses", o, list, [[0, 1, 16]], { low: 29 }),
          ),
      },
      "deep synthesizer": {
        ...{ level: -4, hall: 0, cut: 24 },
        play: () =>
          on([2, 3, 4, 5], (o, list) =>
            low("sub", o, list, [[0, 1, 15]], { low: 29 }),
          ),
      },
      harpsichord: {
        ...{ level: -12, hall: 0.4 },
        play: () =>
          on([1, 2, 3, 5, 6], (o, list) =>
            chop("harpsichord", o, list, "x...x...", {
              low: 60,
              count: 4,
              long: 3,
            }),
          ),
      },
      icicles: {
        ...{ level: -14, hall: 1 },
        play: () =>
          on([0, 1, 2, 4, 6], (o, list) =>
            arp("celesta", o, list, {
              low: 80,
              order: [1, -1, -1, 3, -1, -1, 0, -1, 2, -1, -1],
              pan: 0.5,
            }),
          ),
      },
      choir: {
        ...{ level: -10, hall: 1 },
        play: () =>
          on([4, 5], (o, list) => pad("choir", o, list, { low: 60, count: 3 })),
      },
      drum: {
        ...{ level: -9, hall: 0.9, cut: 28 },
        play: () => {
          on([2, 3, 4, 5], (o) => play.bigDrum(o, 0.8))
          for (const i of [3, 5]) roll("timpani", i * P, 16, 0.7)
        },
      },
    }
  },
}
