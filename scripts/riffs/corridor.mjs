/*
 * Chopin's saddest Prelude, found on a record that somebody left in a room: a slow break,
 * a piano that sinks by half tones, and the needle still going.
 */
import { chords, playBreak, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
export const SINKS = chords(
  "Em/G:16 B7/F#:16 B7b5/F:16 E7:16 Am/E:16 F#m7b5:16 B7b5/F:16 B7:16",
  P,
)
export const SIGH = tune(
  `B4:12 C5:4 | B4:12 C5:4 | B4:12 C5:4 | B4:12 Bb4:4
   A4:12 B4:4 | A4:12 B4:4 | A4:12 B4:4 | A4:8 F#4:8`,
  P,
)
// Ours, for whoever answers from the far end
export const ANSWER = tune(
  `r:8 E5:4 G5:4 | F#5:12 D#5:4 | r:8 F5:4 A5:4 | G#5:12 E5:4
   r:8 E5:4 C5:4 | r:4 C5:4 E5:8 | D#5:12 F5:4 | F#5:8 D#5:8`,
  P,
)
const ROUNDS = [0, 1, 2, 3, 4, 5]

export default {
  title: "Endless Corridor",
  after: "Chopin: Prelude in E minor, Op. 28 No. 4",
  about:
    "A dusty, slow break under a piano that keeps sinking, with crackle, organ and ghosts. For the small hours.",
  ...{ bpm: 86, steps: 6 * P, phrase: P, swing: 0.14, hall: 2.8 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    return {
      "the break": {
        ...{ level: 1, leads: 0.4, cut: 35, rough: 1.6, hall: 0.12 },
        play: () => {
          on([1, 2, 4], (o, i) =>
            playBreak(kit, o, 8, { cymbal: i === 1 ? "oldHat" : "ride" }),
          )
          // Only some of it, for the breath in the middle
          beat("oldKick", 3.5 * P, P / 2, "x.........x.....")
          beat("oldSnare", 3.5 * P, P / 2, "............x...")
          playBreak(kit, 5 * P, 4)
        },
      },
      "second drummer": {
        ...{ level: -8, rough: 2.4, hall: 0.3 },
        play: () =>
          on([2, 4], (o) => {
            beat("highSnare", o, P, "...-..o....-.o.-")
            beat("tambourine", o, P, "..x...x...x...xo")
          }),
      },
      "piano off the record": {
        ...{ level: -3, rough: 1.2, hall: 0.3 },
        play: () =>
          on(ROUNDS, (o) =>
            chop("piano", o, SINKS, "x.o.o.o.o.o.o.o.", {
              low: 52,
              count: 3,
              long: 1.9,
            }),
          ),
      },
      "piano tune": {
        ...{ level: -2, hall: 0.5 },
        play: () =>
          on([1, 2, 4], (o) =>
            line("piano", o, SIGH, 1, { up: 12, pan: 0.15 }),
          ),
      },
      "one violin": {
        ...{ level: -2, hall: 0.8 },
        play: () =>
          on([3], (o) => line("solo", o, SIGH, 1, { up: 12, pan: -0.2 })),
      },
      "violins, held": {
        ...{ level: -8, hall: 0.7 },
        play: () =>
          on([2, 3, 4, 5], (o) =>
            pad("violins", o, SINKS, { low: 63, count: 3 }),
          ),
      },
      "the far end": {
        ...{ level: -6, hall: 1 },
        play: () =>
          on([2, 4], (o) =>
            line("vibraphone", o, ANSWER, 1, { long: 1.3, pan: 0.5 }),
          ),
      },
      cellos: {
        ...{ level: -6, hall: 0.5 },
        play: () =>
          on([2, 3, 4], (o) => inner("celli", o, SINKS, { from: 53 })),
      },
      bass: {
        ...{ level: -2, cut: 28, hall: 0 },
        play: () =>
          on([1, 2, 4], (o) => {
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
      organ: {
        ...{ level: -10, rough: 0.8, hall: 0.6 },
        play: () =>
          on([1, 2, 4, 5], (o) =>
            chop("organ", o, SINKS, "x.....x.........", {
              low: 57,
              count: 3,
              long: 5,
            }),
          ),
      },
      rhodes: {
        level: -10,
        play: () =>
          on([2, 4], (o) =>
            arp("rhodes", o, SINKS, {
              low: 64,
              order: [0, -1, 2, 1, -1, 3, -1, 2],
              long: 2,
            }),
          ),
      },
      ghosts: {
        ...{ level: -9, rough: 0.6, hall: 1 },
        play: () =>
          on([0, 3, 4], (o) => pad("choir", o, SINKS, { low: 59, count: 3 })),
      },
      "music box in a drawer": {
        ...{ level: -13, rough: 1.5, hall: 0.8 },
        play: () =>
          on([0, 3, 5], (o) =>
            arp("musicBox", o, SINKS, {
              low: 76,
              order: [0, -1, 2, -1, 1, -1, -1],
              pan: -0.5,
            }),
          ),
      },
      "a hand on the record": {
        ...{ level: -11, hall: 0.4 },
        play: () => {
          for (const [at, steps, times] of [
            [1, 4, 2],
            [2, 6, 4],
            [4, 6, 3],
            [4.5, 3, 2],
          ])
            play.scratch(at * P - steps, steps, times)
          on([2, 4], (o) =>
            [44, 46, 108].forEach((s) => play.scratch(o + s, 2, 1, 0.7)),
          )
        },
      },
      "the needle": {
        ...{ level: -19, hall: 0 },
        play: () => on(ROUNDS, (o) => play.crackle(o, P)),
      },
    }
  },
}
