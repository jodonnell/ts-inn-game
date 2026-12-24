/*
 * The storm of summer.mjs at half its speed, heard from the cellar. Its falling scales
 * take twelve steps and a bar here sixteen, so they come down somewhere else each time.
 */
import { chords, playBreak, stretched } from "../orchestra.mjs"
import { FALLS, FLASH, LONG } from "./summer.mjs"

/** Steps in a round of eight bars */
const P = 128
const STORM = chords(
  "Gm:16 Eb:16 Cm:16 D7:16 Gm/Bb:16 Ebmaj7:16 Cm7:16 D7:16",
  P,
)
const FLOOD = chords(
  "Gm:16 Dm/F:16 Ebmaj7:16 Bb/D:16 Cm7:16 Gm/Bb:16 Am7b5:16 D7:16",
  P,
)
const FORM = [STORM, STORM, FLOOD, STORM, FLOOD, FLOOD, STORM]
/** Bars of three beats of the storm, in two beats less */
const TUNE = stretched(LONG, 2 / 3)

export default {
  title: "Storm Cellar",
  after: "Vivaldi: Summer, third movement",
  about:
    "The summer storm at half speed over heavy, dusty drums. Darker than the others.",
  ...{ bpm: 88, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 3 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner, loop, roll } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, FORM[i], i))
    const DRUMS = [1, 2, 3, 5]
    return {
      "the break": {
        ...{ level: 1.5, leads: 0.45, cut: 35, rough: 1.8, hall: 0.15 },
        play: () => {
          on(DRUMS, (o, _, i) =>
            playBreak(kit, o, 8, {
              cymbal: i % 2 ? "oldHat" : "ride",
              rushes: i !== 2,
            }),
          )
          playBreak(kit, 6 * P, 4)
        },
      },
      "falling scales": {
        ...{ level: -5, hall: 0.5 },
        play: () => {
          loop("violinsShort", [0.5 * P, P], FALLS, 24, {
            grow: [0.4, 1],
            pan: -0.3,
          })
          loop("violinsShort", [2 * P, 4 * P], FALLS, 24, {
            grow: [0.6, 1],
            pan: -0.3,
          })
          loop("violinsShort", [5 * P, 6 * P], FALLS, 12, {
            grow: [0.7, 1],
            pan: -0.3,
          })
        },
      },
      "the same, out of step": {
        ...{ level: -9, hall: 0.8 },
        play: () => {
          loop("violinsShort", [3 * P, 4 * P], FLASH, 22, {
            grow: [0.4, 1],
            pan: 0.6,
          })
          loop("violinsShort", [5 * P, 6.5 * P], FLASH, 14, {
            grow: [1, 0.4],
            pan: 0.6,
          })
        },
      },
      "violas, off the record": {
        ...{ level: -4, rough: 1.2, hall: 0.3 },
        play: () =>
          on([0, 1, 2, 3, 4, 5, 6], (o, list) =>
            arp("violasShort", o, list, {
              low: 55,
              order: [0, 2, 1, 2, 3, 2, 1, 2],
              pan: 0.2,
            }),
          ),
      },
      "one violin": {
        ...{ level: -1, hall: 0.8 },
        play: () => on([2, 4], (o) => line("solo", o, TUNE, 1, { pan: -0.1 })),
      },
      "all the violins": {
        ...{ level: -2, hall: 0.7 },
        play: () =>
          on([5], (o) => {
            line("violins", o, TUNE, 1, { pan: -0.2 })
            line("violins", o, TUNE, 0.7, { up: 12, pan: 0.2 })
          }),
      },
      "violas, held": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5, 6], (o, list) =>
            pad("violas", o, list, { low: 55, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([2, 3, 4, 5], (o, list) => inner("celli", o, list, { from: 52 })),
      },
      basses: {
        ...{ level: -6, cut: 28, hall: 0.3 },
        play: () =>
          on([0, 2, 3, 4, 5, 6], (o, list) =>
            low("basses", o, list, [[0, 1, 16]], { low: 31 }),
          ),
      },
      bass: {
        ...{ level: -2, cut: 28, hall: 0 },
        play: () =>
          on(DRUMS, (o, list) => {
            low("bass", o, list, [
              [0, 1, 3],
              [3, 1, 2, 0.7],
              [7, 8, 1, 0.6],
              [10, 1, 3, 0.9],
              [14, 5, 1, 0.6],
              [15, "<", 1, 0.5],
            ])
            low("sub", o, list, [
              [0, 1, 6, 0.5],
              [10, 1, 5, 0.5],
            ])
          }),
      },
      piano: {
        ...{ level: -7, rough: 1.2, hall: 0.4 },
        play: () =>
          on([1, 2, 3, 4, 5], (o, list) =>
            chop("piano", o, list, "x.....o.....x...", {
              low: 55,
              count: 3,
              long: 5,
            }),
          ),
      },
      organ: {
        ...{ level: -11, rough: 0.8, hall: 0.7 },
        play: () =>
          on([3, 4, 5], (o, list) =>
            pad("organ", o, list, { low: 58, count: 3 }),
          ),
      },
      ghosts: {
        ...{ level: -10, hall: 1 },
        play: () =>
          on([4, 5], (o, list) => pad("choir", o, list, { low: 58, count: 3 })),
      },
      "second drummer": {
        ...{ level: -11, rough: 2, hall: 0.3 },
        play: () =>
          on([3, 5], (o) => {
            beat("highSnare", o, P, "...-..o....-.o.-")
            beat("tambourine", o, P, "..x...x...x...xo")
          }),
      },
      "thunder and scratches": {
        ...{ level: -10, cut: 28, hall: 0.9 },
        play: () => {
          on([0, 4], (o) => play.bigDrum(o, 0.9))
          roll("timpani", 5 * P, 32, 0.7)
          for (const at of [1, 3, 5]) play.scratch(at * P - 4, 4, 2)
        },
      },
      "the needle": {
        ...{ level: -19, hall: 0 },
        play: () => on([0, 1, 2, 3, 4, 5, 6], (o) => play.crackle(o, P)),
      },
    }
  },
}
