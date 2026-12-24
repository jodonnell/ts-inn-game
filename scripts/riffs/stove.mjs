/*
 * The slow movement of Vivaldi's Winter, where somebody sits by the fire while it rains
 * outside. The plucked drops are his idea; the tune and the chords are ours.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
export const FIRE = chords(
  "Eb:16 Bb/D:16 Cm7:16 Gm/Bb:16 Abmaj7:16 Eb/G:16 Fm7:16 Bb7sus:8 Bb7:8",
  P,
)
export const WINDOW = chords(
  "Cm:16 Gm/Bb:16 Abmaj7:16 Eb/G:16 Fm7:16 Cm/Eb:16 Abmaj7:16 Bb:16",
  P,
)
export const WARM = tune(
  `Bb4:4 G5:8 F5:2 Eb5:2 | F5:6 D5:2 Bb4:8 | Eb5:4 G5:4 Bb5:6 Ab5:2 | G5:12 D5:4
   C5:4 Eb5:4 Ab5:6 G5:2 | G5:8 Bb4:4 Eb5:4 | F5:6 G5:2 Ab5:4 C5:4 | Eb5:8 D5:8`,
  P,
)
export const COLD = tune(
  `G5:10 Eb5:2 C5:4 | D5:12 Bb4:4 | C5:4 Eb5:4 G5:8 | Bb5:10 G5:6
   Ab5:8 C6:8 | G5:12 Eb5:4 | C5:6 Eb5:6 Ab5:4 | F5:8 D5:8`,
  P,
)
const FORM = [FIRE, FIRE, WINDOW, FIRE, FIRE]

export default {
  title: "Winter, by the Stove",
  after: "Vivaldi: Winter, second movement",
  about:
    "One violin, plucked raindrops and slow strings that keep filling in. For a wet evening with nowhere to be.",
  ...{ bpm: 68, steps: FORM.length * P, phrase: P, hall: 3.4 },
  layers({ play, line, pad, arp, low, inner, loop }) {
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    return {
      "one violin": {
        ...{ level: 0, hall: 0.6 },
        play: () => {
          on([1, 3], (o) => line("solo", o, WARM, 1, { pan: -0.15 }))
          on([2], (o) => line("solo", o, COLD, 1, { pan: -0.15 }))
        },
      },
      "raindrops 1": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([0, 1, 2, 3, 4], (o, list) =>
            arp("pizz", o, list, {
              low: 63,
              order: [0, 2, 1, 3, 2, 1, 3, 2],
              g: 0.8,
              pan: -0.55,
            }),
          ),
      },
      "raindrops 2": {
        ...{ level: -9, hall: 0.7 },
        // Seven against eight
        play: () =>
          on([1, 2, 3, 4], (o, list) =>
            arp("pizz", o, list, {
              low: 67,
              order: [2, -1, 0, 3, -1, 1, -1],
              pan: 0.6,
            }),
          ),
      },
      "drops in a bucket": {
        ...{ level: -15, hall: 1 },
        play: () =>
          on([0, 1, 2, 3, 4], (o, list) =>
            arp("celesta", o, list, {
              low: 79,
              order: [2, -1, -1, -1, 0, -1, -1, 3, -1, -1, -1, 1, -1],
              pan: 0.2,
            }),
          ),
      },
      "violins, held": {
        ...{ level: -7, hall: 0.7 },
        play: () =>
          on([1, 2, 3, 4], (o, list, i) =>
            pad("violins", o, list, {
              low: 62,
              count: i === 3 ? 4 : 3,
              g: 0.8,
            }),
          ),
      },
      "all the violins": {
        ...{ level: -3, hall: 0.7 },
        play: () =>
          on([3], (o) => line("violins", o, WARM, 1, { up: 12, pan: 0.1 })),
      },
      "violas' own tune": {
        ...{ level: -6, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4], (o, list) => inner("violas", o, list, { from: 60 })),
      },
      "violas, rocking": {
        ...{ level: -10, hall: 0.5 },
        play: () =>
          on([2, 3], (o, list) =>
            arp("violas", o, list, {
              low: 55,
              order: [0, 1, 2, 1],
              every: 2,
              long: 1.1,
              pan: 0.35,
            }),
          ),
      },
      cellos: {
        ...{ level: -5, hall: 0.5, cut: 60 },
        play: () =>
          on([0, 1, 2, 3, 4], (o, list) =>
            low(
              "celli",
              o,
              list,
              [
                [0, 1, 8],
                [8, 5, 8, 0.7],
              ],
              { low: 41 },
            ),
          ),
      },
      "cellos sing too": {
        ...{ level: -5, hall: 0.6 },
        play: () =>
          on([4], (o) => line("celli", o, WARM, 1, { up: -12, pan: 0.2 })),
      },
      basses: {
        ...{ level: -6, hall: 0.3, cut: 28 },
        play: () =>
          on([1, 2, 3, 4], (o, list) =>
            low("basses", o, list, [[0, 1, 16]], { low: 31 }),
          ),
      },
      "deep synthesizer": {
        ...{ level: -7, hall: 0, cut: 24 },
        play: () =>
          on([2, 3], (o, list) =>
            low("sub", o, list, [[0, 1, 15]], { low: 31 }),
          ),
      },
      "soft piano": {
        ...{ level: -10, hall: 0.6 },
        play: () =>
          on([0, 2, 3, 4], (o, list) =>
            arp("piano", o, list, {
              low: 51,
              order: [0, 2, 4, 3],
              every: 4,
              long: 1.1,
              g: 0.7,
              pan: 0.1,
            }),
          ),
      },
      choir: {
        ...{ level: -12, hall: 1 },
        play: () =>
          on([3], (o, list) => pad("choir", o, list, { low: 58, count: 3 })),
      },
      "high harmonics": {
        ...{ level: -14, hall: 1 },
        play: () =>
          loop("flute", [2 * P, 5 * P], tune("G6:14 r:4 Eb6:14 r:12", 44), 44, {
            grow: [1, 0.6],
            pan: 0.5,
          }),
      },
    }
  },
}
