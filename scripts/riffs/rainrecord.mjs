/*
 * The stove of stove.mjs an hour later: its raindrops have been sampled and go round on an
 * old record, with the slow break of corridor.mjs under them.
 */
import { playBreak } from "../orchestra.mjs"
import { COLD, FIRE, WARM, WINDOW } from "./stove.mjs"

/** Steps in a round of eight bars */
const P = 128
const FORM = [WINDOW, WINDOW, FIRE, WINDOW, FIRE, WINDOW]

export default {
  title: "Rain on the Record",
  after: "Vivaldi: Winter, second movement",
  about:
    "Plucked raindrops sampled off old vinyl, a lazy break, and one violin that won't go to bed.",
  ...{ bpm: 78, steps: FORM.length * P, phrase: P, swing: 0.16, hall: 3 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    const DRUMS = [1, 2, 4]
    const tuneOf = (list) => (list === FIRE ? WARM : COLD)
    return {
      "the break": {
        ...{ level: 3, leads: 0.6, cut: 35, rough: 1.5, hall: 0.12 },
        play: () => {
          on(DRUMS, (o, _, i) =>
            playBreak(kit, o, 8, {
              cymbal: i === 1 ? "oldHat" : "ride",
              rushes: i !== 1,
            }),
          )
          playBreak(kit, 5 * P, 4)
        },
      },
      "raindrops off the record": {
        ...{ level: -3, rough: 1.3, hall: 0.35 },
        play: () =>
          on([0, 1, 2, 3, 4, 5], (o, list) =>
            arp("pizz", o, list, {
              low: 60,
              order: [0, 2, 1, 3, 2, 1, 3, 2],
              pan: -0.25,
            }),
          ),
      },
      "raindrops adrift": {
        ...{ level: -8, hall: 0.8 },
        play: () =>
          on([1, 2, 3, 4], (o, list) =>
            arp("pizz", o, list, {
              low: 67,
              order: [2, -1, 0, 3, -1, 1, -1],
              pan: 0.6,
            }),
          ),
      },
      "one violin": {
        ...{ level: 0, hall: 0.8 },
        play: () =>
          on([1, 2, 3], (o, list) =>
            line("solo", o, tuneOf(list), 1, { pan: -0.1 }),
          ),
      },
      "all the violins": {
        ...{ level: -2, hall: 0.7 },
        play: () =>
          on([4], (o, list) => {
            line("violins", o, tuneOf(list), 1, { pan: -0.15 })
            line("violins", o, tuneOf(list), 0.7, { up: 12, pan: 0.2 })
          }),
      },
      "violins, held": {
        ...{ level: -9, hall: 0.7 },
        play: () =>
          on([2, 3, 4, 5], (o, list) =>
            pad("violins", o, list, { low: 62, count: 3, g: 0.8 }),
          ),
      },
      "violas' own tune": {
        ...{ level: -6, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4, 5], (o, list) =>
            inner("violas", o, list, { from: 60 }),
          ),
      },
      cellos: {
        ...{ level: -6, hall: 0.5, cut: 60 },
        play: () =>
          on([0, 3, 4, 5], (o, list) =>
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
      bass: {
        ...{ level: -2, cut: 28, hall: 0 },
        play: () =>
          on(DRUMS, (o, list) => {
            low(
              "bass",
              o,
              list,
              [
                [0, 1, 5],
                [6, 5, 1, 0.6],
                [7, 8, 2, 0.6],
                [10, 1, 4, 0.9],
                [15, "<", 1, 0.5],
              ],
              { low: 31 },
            )
            low(
              "sub",
              o,
              list,
              [
                [0, 1, 7, 0.5],
                [10, 1, 5, 0.5],
              ],
              { low: 31 },
            )
          }),
      },
      "soft piano": {
        ...{ level: -6, rough: 0.9, hall: 0.5 },
        play: () =>
          on([0, 1, 2, 3, 4, 5], (o, list) =>
            chop("piano", o, list, "x.....o...x.....", {
              low: 53,
              count: 4,
              long: 5,
            }),
          ),
      },
      rhodes: {
        level: -11,
        play: () =>
          on([2, 4], (o, list) =>
            arp("rhodes", o, list, {
              low: 65,
              order: [0, -1, 2, 1, -1, 3, -1, 2],
              long: 2,
            }),
          ),
      },
      ghosts: {
        ...{ level: -11, rough: 0.6, hall: 1 },
        play: () =>
          on([3, 4], (o, list) => pad("choir", o, list, { low: 58, count: 3 })),
      },
      "drops in a bucket": {
        ...{ level: -14, hall: 1 },
        play: () =>
          on([0, 1, 3, 5], (o, list) =>
            arp("celesta", o, list, {
              low: 79,
              order: [2, -1, -1, -1, 0, -1, -1, 3, -1, -1, -1, 1, -1],
              pan: 0.4,
            }),
          ),
      },
      "second drummer": {
        ...{ level: -12, rough: 2, hall: 0.3 },
        play: () =>
          on([2, 4], (o) => beat("tambourine", o, P, "..x...x...x...xo")),
      },
      "a hand on the record": {
        ...{ level: -13, hall: 0.4 },
        play: () => {
          for (const [at, steps, times] of [
            [1, 4, 2],
            [4, 6, 3],
          ])
            play.scratch(at * P - steps, steps, times)
        },
      },
      "the needle": {
        ...{ level: -18, hall: 0 },
        play: () => on([0, 1, 2, 3, 4, 5], (o) => play.crackle(o, P)),
      },
    }
  },
}
