/*
 * The birds of Vivaldi's Spring without the party that they come to: scraps of his theme,
 * each going round at a length of its own, over a bass that takes its time.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
const DAWN = chords(
  "Amaj7:16 E/G#:16 F#m7:16 C#m7:16 Amaj7:16 E/B:16 B7sus:16 B:16",
  P,
)
const ROUNDS = 6
// Only notes that fit every chord, so that they can meet however they like
const SCRAPS = [
  // The theme's own first notes, and its answer
  [tune("E5:2 G#5:2 G#5:2 G#5:2 F#5:1 E5:1 B5:6", 16), 16],
  [tune("B5:1 B5:1 B5:1 B5:1 C#6:1 B5:1 r:4", 10), 10],
  [tune("E6:0.5 F#6:0.5 E6:0.5 F#6:0.5 E6:1 B5:1 r:3", 7), 7],
  [tune("G#5:1 F#5:1 E5:1 B4:1 r:5", 9), 9],
  [tune("B6:0.5 G#6:0.5 B6:0.5 G#6:0.5 E6:1 r:10", 13), 13],
]
// Ours
const LONG = tune(
  `C#5:12 E5:4 | B4:16 | A4:4 C#5:4 E5:8 | G#5:12 E5:4
   C#5:4 E5:4 A5:8 | G#5:12 B5:4 | F#5:8 E5:8 | D#5:8 F#5:8`,
  P,
)

export default {
  title: "Spring, First Light",
  after: "Vivaldi: Spring, first movement",
  about:
    "Scraps of birdsong that drift against each other over slow, deep chords. For a new morning.",
  ...{ bpm: 80, steps: ROUNDS * P, phrase: P, hall: 3.2 },
  layers({ line, pad, arp, low, inner, loop }) {
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, DAWN, i))
    const bird = (which, from, until, how) => () => {
      const [notes, every] = SCRAPS[which]
      loop("solo", [from * P, until * P], notes, every, { long: 1.1, ...how })
    }
    return {
      "bird 1": {
        ...{ level: -5, hall: 0.7 },
        play: bird(1, 0, 5.5, { grow: [0.6, 1], pan: -0.6 }),
      },
      "bird 2": {
        ...{ level: -7, hall: 0.8 },
        play: bird(2, 0.5, 5, { grow: [0.4, 1], pan: 0.6 }),
      },
      "bird 3": {
        ...{ level: -7, hall: 0.8 },
        play: bird(3, 1, 5.75, { grow: [0.5, 1], pan: 0.2 }),
      },
      "bird 4, far off": {
        ...{ level: -13, hall: 1 },
        play: bird(4, 1.5, 6, { pan: -0.3 }),
      },
      "Vivaldi's theme": {
        ...{ level: -5, hall: 0.6 },
        play: () => {
          const [notes, every] = SCRAPS[0]
          loop("violinsShort", [2 * P, 3 * P], notes, 2 * every, {
            grow: [0.4, 0.8],
            pan: -0.3,
          })
          loop("violinsShort", [3 * P, 5 * P], notes, every, {
            grow: [0.7, 1],
            pan: -0.3,
          })
        },
      },
      "violins, high and slow": {
        ...{ level: 0, hall: 0.7 },
        play: () => {
          on([2, 4], (o) => line("violins", o, LONG, 0.9, { pan: 0.1 }))
          on([4], (o) => line("violins", o, LONG, 0.7, { up: 12, pan: 0.3 }))
        },
      },
      "one violin alone": {
        ...{ level: -2, hall: 0.8 },
        play: () =>
          on([3], (o) => line("solo", o, LONG, 1, { up: 12, pan: 0 })),
      },
      "violas, murmuring": {
        ...{ level: -9, hall: 0.5 },
        play: () =>
          on([1, 2, 3, 4], (o, list) =>
            arp("violasShort", o, list, {
              low: 56,
              order: [0, 1, 2, 3, 2, 1],
              pan: 0.4,
            }),
          ),
      },
      "violins, held": {
        ...{ level: -9, hall: 0.7 },
        play: () =>
          on([2, 3, 4], (o, list) =>
            pad("violins", o, list, { low: 64, count: 3, g: 0.8 }),
          ),
      },
      "violas, held": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4, 5], (o, list) =>
            pad("violas", o, list, { low: 56, count: 3 }),
          ),
      },
      cellos: {
        ...{ level: -4, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4], (o, list) => inner("celli", o, list, { from: 52 })),
      },
      basses: {
        ...{ level: -4, hall: 0.4, cut: 28 },
        play: () =>
          on([0, 1, 2, 3, 4, 5], (o, list) =>
            low("basses", o, list, [[0, 1, 16]], { low: 32 }),
          ),
      },
      "deep synthesizer": {
        ...{ level: -4, hall: 0, cut: 24 },
        play: () =>
          on([1, 2, 3, 4], (o, list) =>
            low("sub", o, list, [[0, 1, 15.5]], { low: 28 }),
          ),
      },
      harp: {
        ...{ level: -12, hall: 0.7 },
        play: () =>
          on([2, 3, 4, 5], (o, list) =>
            arp("harp", o, list, {
              low: 52,
              order: [0, 2, 4, 5, 4, 2],
              every: 2,
              long: 3,
              pan: -0.5,
            }),
          ),
      },
      choir: {
        ...{ level: -12, hall: 1 },
        play: () =>
          on([4], (o, list) => pad("choir", o, list, { low: 59, count: 3 })),
      },
    }
  },
}
