/*
 * The storm of Vivaldi's Summer, in pieces: its hammered notes and its falling scales go
 * round in circles of their own, over slow chords that are ours. A bar has twelve steps.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of sixteen bars of three beats */
const P = 192
const STORM = chords(
  "Gm:24 Eb:24 Cm:24 D:24 Gm/Bb:24 Ebmaj7:24 Cm7:24 D7:24",
  P,
)
// The bass goes down the stairs.
const FLOOD = chords(
  "Gm:24 Dm/F:24 Ebmaj7:24 Bb/D:24 Cm7:24 Gm/Bb:24 Am7b5:24 D7:24",
  P,
)
const FORM = [STORM, STORM, FLOOD, STORM, FLOOD, FLOOD, STORM]
export const FALLS = tune(
  "G5:1 F5:1 Eb5:1 D5:1 C5:1 Bb4:1 A4:1 G4:1 A4:1 Bb4:1 C5:1 D5:1",
  12,
)
export const FLASH = tune("D6:1 C6:1 Bb5:1 A5:1 G5:1 F5:1 Eb5:1 D5:1", 8)
// Ours: somebody at a window
export const LONG = tune(
  `D5:18 Eb5:6 | F5:18 D5:6 | G5:24 | F5:12 D5:12
   Eb5:18 G5:6 | Bb5:18 G5:6 | A5:12 C6:12 | F#5:12 A5:12`,
  P,
)

export default {
  title: "Summer, Coming Through the Roof",
  after: "Vivaldi: Summer, third movement",
  about:
    "The storm, cut up and looped: racing strings over slow chords. For when it all goes wrong at once.",
  ...{ bpm: 148, steps: FORM.length * P, phrase: P, hall: 2.6 },
  layers({ play, line, pad, arp, low, inner, loop, roll }) {
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    const ACCENTS = [
      1, 0.45, 0.5, 0.8, 0.45, 0.5, 0.95, 0.5, 0.75, 0.5, 0.85, 0.5,
    ]
    /** One note of each chord, hammered: the storm comes nearer and goes. */
    const hammer = (inst, rounds, from, pan, every = 1) =>
      on(rounds, (o, list) => {
        for (const { at, steps, tones } of list) {
          let m = from
          while (!tones.includes(m % 12)) m += 1
          for (let s = 0; s < steps; s += every) {
            const wave = 0.7 + 0.3 * Math.sin((Math.PI * (at + s)) / P)
            play[inst](o + at + s, m, every, ACCENTS[s % 12] * wave, pan)
          }
        }
      })
    return {
      "violins, hammering": {
        ...{ level: -3, hall: 0.35 },
        play: () => hammer("violinsShort", [0, 1, 2, 3, 5, 6], 67, -0.45),
      },
      "second violins": {
        ...{ level: -5, hall: 0.35 },
        play: () => hammer("violinsShort", [1, 2, 3, 5, 6], 62, 0.4),
      },
      "violas, round and round": {
        ...{ level: -5, hall: 0.35 },
        play: () =>
          on([1, 2, 3, 4, 5, 6], (o, list) =>
            arp("violasShort", o, list, {
              low: 55,
              order: [0, 2, 1, 2, 3, 2, 1, 2],
              pan: 0.15,
            }),
          ),
      },
      "falling scales": {
        ...{ level: -4, hall: 0.4 },
        play: () => {
          loop("violinsShort", [P, 2 * P], FALLS, 24, {
            grow: [0.4, 1],
            pan: -0.2,
          })
          loop("violinsShort", [3 * P, 4 * P], FALLS, 12, {
            grow: [0.6, 1],
            pan: -0.2,
          })
          loop("violinsShort", [5 * P, 6 * P], FALLS, 12, {
            grow: [0.8, 1],
            pan: -0.2,
          })
        },
      },
      "the same, out of step": {
        ...{ level: -7, hall: 0.5 },
        // Eight notes every fourteen or ten steps, so they never land where they did
        play: () => {
          loop("violinsShort", [3 * P, 4 * P], FLASH, 14, {
            grow: [0.4, 1],
            pan: 0.6,
          })
          loop("violinsShort", [5 * P, 6 * P], FLASH, 10, {
            grow: [0.5, 1],
            pan: 0.6,
          })
          loop("violinsShort", [6 * P, 6.5 * P], FLASH, 22, {
            grow: [0.9, 0.3],
            pan: 0.6,
          })
        },
      },
      "violins, high and slow": {
        ...{ level: 0, hall: 0.7 },
        play: () => {
          on([2, 5], (o) => line("violins", o, LONG, 1, { pan: -0.2 }))
          on([3, 5], (o) => line("violins", o, LONG, 0.7, { up: 12, pan: 0.2 }))
        },
      },
      "one violin alone": {
        ...{ level: -2, hall: 0.8 },
        play: () => on([4], (o) => line("solo", o, LONG, 1, { pan: -0.1 })),
      },
      "violas, held": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5, 6], (o, list) =>
            pad("violas", o, list, { low: 55, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -4, hall: 0.5 },
        play: () =>
          on([1, 2, 3, 4, 5], (o, list) =>
            inner("celli", o, list, { from: 52 }),
          ),
      },
      "cellos, driving": {
        ...{ level: -5, cut: 60 },
        play: () =>
          on([0, 1, 2, 3, 5, 6], (o, list) =>
            low(
              "celliShort",
              o,
              list,
              [
                [0, 1, 2],
                [2, 1, 2, 0.6],
                [4, 1, 2, 0.7],
                [6, 1, 2, 0.9],
                [8, 5, 2, 0.7],
                [10, 1, 2, 0.7],
              ],
              { every: 12, low: 38 },
            ),
          ),
      },
      basses: {
        ...{ level: -4, cut: 28, hall: 0.3 },
        play: () =>
          on([1, 2, 3, 4, 5, 6], (o, list) =>
            low("basses", o, list, [[0, 1, 24]], { every: 24, low: 31 }),
          ),
      },
      "deep synthesizer": {
        ...{ level: -4, cut: 24, hall: 0 },
        play: () =>
          on([2, 3, 4, 5], (o, list) =>
            low("sub", o, list, [[0, 1, 23]], { every: 24, low: 28 }),
          ),
      },
      harpsichord: {
        ...{ level: -13, hall: 0.3 },
        play: () =>
          on([0, 1, 3, 5, 6], (o, list) =>
            arp("harpsichord", o, list, {
              low: 60,
              order: [3, 2, 1, 0, 1, 2],
              long: 1.5,
              pan: 0.5,
            }),
          ),
      },
      choir: {
        ...{ level: -10, hall: 1 },
        play: () =>
          on([4, 5], (o, list) => pad("choir", o, list, { low: 58, count: 3 })),
      },
      "thunder far off": {
        ...{ level: -8, cut: 28, hall: 0.9 },
        play: () => {
          for (const i of [2, 3, 5]) roll("timpani", i * P, 24, 0.8)
          on([0, 2, 4, 5], (o) => play.bigDrum(o, 0.8))
        },
      },
    }
  },
}
