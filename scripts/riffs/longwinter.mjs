/*
 * Chopin's Prelude and Vivaldi's Winter at once: the chords that sink and the dusty break
 * of corridor.mjs, under cold notes that are stamped one on top of the other.
 */
import { playBreak } from "../orchestra.mjs"
import { ANSWER, SIGH, SINKS } from "./corridor.mjs"

/** Steps in a round of eight bars */
const P = 128

export default {
  title: "The Long Winter",
  after: "Chopin: Prelude in E minor, with Vivaldi: Winter",
  about:
    "Chopin's sinking chords and dusty drums, with Vivaldi's shivering strings piling up on top.",
  ...{ bpm: 84, steps: 7 * P, phrase: P, swing: 0.12, hall: 3 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    const DRUMS = [1, 2, 3, 5]
    /** One note of each chord, stamped on the eighths */
    const stamp = (inst, rounds, from, place, pan) =>
      on(rounds, (o) =>
        arp(inst, o, SINKS, {
          low: from,
          order: [place],
          every: 2,
          long: 0.8,
          pan,
        }),
      )
    return {
      "the break": {
        ...{ level: 3.5, leads: 0.6, cut: 35, rough: 1.6, hall: 0.12 },
        play: () => {
          on(DRUMS, (o, i) =>
            playBreak(kit, o, 8, {
              cymbal: i === 1 ? "oldHat" : "ride",
              rushes: i !== 2,
            }),
          )
          beat("oldKick", 4.5 * P, P / 2, "x.........x.....")
          beat("oldSnare", 4.5 * P, P / 2, "............x...")
          playBreak(kit, 6 * P, 4)
        },
      },
      "piano off the record": {
        ...{ level: -4, rough: 1.2, hall: 0.3 },
        play: () =>
          on([0, 1, 2, 3, 4, 5, 6], (o) =>
            chop("piano", o, SINKS, "x.o.o.o.o.o.o.o.", {
              low: 52,
              count: 3,
              long: 1.9,
            }),
          ),
      },
      "cellos, stamping": {
        ...{ level: -6, hall: 0.4, cut: 60 },
        play: () =>
          on([1, 2, 3, 5], (o) =>
            low(
              "celliShort",
              o,
              SINKS,
              [
                [0, 8, 2],
                [2, 8, 2, 0.6],
                [4, 8, 2, 0.75],
                [6, 8, 2, 0.6],
              ],
              { every: 8, low: 28 },
            ),
          ),
      },
      "violas, stamping": {
        ...{ level: -7, hall: 0.4 },
        play: () => stamp("violasShort", [2, 3, 5], 57, 0, 0.3),
      },
      "violins, stamping": {
        ...{ level: -7, hall: 0.4 },
        play: () => {
          stamp("violinsShort", [3, 5], 64, 1, -0.4)
          stamp("violinsShort", [5], 71, 1, 0.45)
        },
      },
      "violins adrift": {
        ...{ level: -9, hall: 0.7 },
        // Five, and seven, against eight: they meet once in a round or so.
        play: () => {
          on([2, 3, 4, 5], (o) =>
            arp("violinsShort", o, SINKS, {
              low: 71,
              order: [2, 0, 1, -1, 0],
              pan: 0.6,
              g: 0.8,
            }),
          )
          on([4, 5, 6], (o) =>
            arp("violinsShort", o, SINKS, {
              low: 74,
              order: [0, 2, 1, -1, 2, -1, -1],
              pan: -0.6,
              g: 0.8,
            }),
          )
        },
      },
      "one violin": {
        ...{ level: -1, hall: 0.8 },
        play: () => {
          on([1, 2, 4], (o) => line("solo", o, SIGH, 1, { up: 12, pan: -0.15 }))
          on([3, 5], (o) =>
            line("solo", o, ANSWER, 0.9, { up: 12, pan: -0.15 }),
          )
        },
      },
      "all the violins": {
        ...{ level: -2, hall: 0.7 },
        play: () => {
          on([3, 5], (o) => line("violins", o, SIGH, 1, { up: 12, pan: 0.15 }))
          on([5], (o) => line("violins", o, SIGH, 0.6, { up: 24, pan: 0.3 }))
        },
      },
      "violas, held": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5, 6], (o) =>
            pad("violas", o, SINKS, { low: 56, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([2, 3, 4, 5, 6], (o) => inner("celli", o, SINKS, { from: 53 })),
      },
      basses: {
        ...{ level: -6, hall: 0.3, cut: 28 },
        play: () =>
          on([0, 2, 3, 4, 5, 6], (o) =>
            low("basses", o, SINKS, [[0, 1, 16]], { low: 28 }),
          ),
      },
      bass: {
        ...{ level: -3, cut: 28, hall: 0 },
        play: () =>
          on(DRUMS, (o) => {
            low("bass", o, SINKS, [
              [0, 1, 4],
              [6, 1, 1, 0.7],
              [7, 8, 1, 0.6],
              [10, 1, 3, 0.9],
              [14, 5, 2, 0.6],
            ])
            low("sub", o, SINKS, [
              [0, 1, 6, 0.5],
              [10, 1, 5, 0.5],
            ])
          }),
      },
      ghosts: {
        ...{ level: -10, rough: 0.6, hall: 1 },
        play: () =>
          on([0, 4, 5, 6], (o) =>
            pad("choir", o, SINKS, { low: 59, count: 3 }),
          ),
      },
      icicles: {
        ...{ level: -14, hall: 1 },
        play: () =>
          on([0, 1, 3, 4, 6], (o) =>
            arp("celesta", o, SINKS, {
              low: 78,
              order: [1, -1, -1, 2, -1, -1, 0, -1, 3, -1, -1],
              pan: 0.5,
            }),
          ),
      },
      "a hand on the record": {
        ...{ level: -13, hall: 0.4 },
        play: () => {
          for (const [at, steps, times] of [
            [1, 4, 2],
            [3, 4, 2],
            [5, 6, 4],
          ])
            play.scratch(at * P - steps, steps, times)
        },
      },
      "the needle": {
        ...{ level: -19, hall: 0 },
        play: () => on([0, 1, 2, 3, 4, 5, 6], (o) => play.crackle(o, P)),
      },
    }
  },
}
