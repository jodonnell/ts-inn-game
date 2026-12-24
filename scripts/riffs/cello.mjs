/*
 * Bach's first Cello Suite at the speed of a fire drill: his way of rocking over three
 * strings, chopped up, with chords in minor under it and a break at 172 beats a minute.
 */
import { chords, midi, playBreak, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
const NIGHT = chords(
  "Em7:16 Cmaj7:16 D7:16 G/B:16 Cmaj7:16 Em/B:16 Am7:16 B7:16",
  P,
)
/** The three strings of each bar, and the note beside the highest. The first are Bach's. */
const ROCKS = `G2 D3 B3 A3 | G2 E3 C4 B3 | A2 F#3 C4 B3 | B2 G3 B3 A3
  C3 G3 E4 D4 | B2 G3 E4 D4 | A2 E3 C4 B3 | B2 F#3 D#4 C#4`
  .split(/[|\n]/)
  .map((bar) => bar.trim().split(" ").map(midi))
  .flatMap(([low, middle, high, beside], bar) =>
    [0, 8].flatMap((half) =>
      [low, middle, high, beside, high, middle, high, middle].map((m, i) => [
        bar * 16 + half + i,
        m,
        1,
      ]),
    ),
  )
// Ours
const HIGH = tune("B4:16 G4:16 F#4:16 D5:16 E5:16 G5:16 E5:10 C5:6 D#5:16", P)

export default {
  title: "Cello, Second Floor, Running",
  after: "Bach: Cello Suite No. 1, Prelude",
  about:
    "The famous cello, chopped over a full-speed break and a growling bass. For chasing something down the hall.",
  ...{ bpm: 172, steps: 12 * P, phrase: P, swing: 0.05, hall: 2.4 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    const FAST = [2, 3, 4, 5, 8, 9, 10]
    /** Every eighth bar the sampler sticks on the first four notes. */
    const STUCK = ROCKS.map(([s, m, l]) =>
      s < 112 ? [s, m, l] : [s, ROCKS[112 + (s % 3)][1], l],
    )
    return {
      "the break": {
        ...{ level: 1.5, leads: 0.55, cut: 35, rough: 1.3, hall: 0.12 },
        play: () =>
          on(FAST, (o, i) =>
            playBreak(kit, o, 8, {
              cymbal: i % 2 ? "ride" : "oldHat",
              rushes: i % 2 === 1 || i === 10,
            }),
          ),
      },
      "kick and snare under it": {
        ...{ level: -4, cut: 35, hall: 0.1 },
        play: () =>
          on(FAST, (o) => {
            beat("kick", o, P, "x.........x.....")
            beat("snare", o, P, "....x.......x...")
          }),
      },
      "one cello": {
        ...{ level: -1, hall: 0.45, cut: 60 },
        play: () =>
          on([0, 1, 6, 7, 11], (o) =>
            line("celliShort", o, ROCKS, 1, { long: 1.6, pan: 0 }),
          ),
      },
      "the cello, chopped": {
        ...{ level: -3, rough: 1, hall: 0.25 },
        play: () =>
          on(FAST, (o, i) =>
            line("celliShort", o, i % 2 ? STUCK : ROCKS, 1, {
              up: 12,
              pan: -0.2,
            }),
          ),
      },
      "violins, a step behind": {
        ...{ level: -9, hall: 0.4 },
        play: () =>
          on([4, 5, 9, 10], (o) =>
            arp("violinsShort", o, NIGHT, {
              low: 69,
              order: [0, 2, 1, 3, 2],
              pan: 0.55,
            }),
          ),
      },
      "violins, high and slow": {
        ...{ level: -2, hall: 0.8 },
        play: () => {
          on([3, 5, 7, 9, 10], (o) =>
            line("violins", o, HIGH, 1, { pan: -0.2 }),
          )
          on([5, 10], (o) =>
            line("violins", o, HIGH, 0.7, { up: 12, pan: 0.3 }),
          )
        },
      },
      "violas, held": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([1, 3, 4, 5, 6, 7, 8, 9, 10, 11], (o) =>
            pad("violas", o, NIGHT, { low: 55, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -7, hall: 0.5 },
        play: () =>
          on([4, 5, 7, 9, 10], (o) => inner("celli", o, NIGHT, { from: 54 })),
      },
      growl: {
        ...{ level: -4, cut: 70, rough: 0.6, hall: 0.05 },
        play: () =>
          on(FAST, (o) =>
            low(
              "growl",
              o,
              NIGHT,
              [
                [0, 1, 6],
                [6, 1, 2, 0.8],
                [11, 1, 4, 0.9],
                [15, "<", 1, 0.6],
              ],
              { low: 40 },
            ),
          ),
      },
      "deep bass": {
        ...{ level: -2, cut: 24, hall: 0 },
        play: () => {
          on(FAST, (o) =>
            low(
              "sub",
              o,
              NIGHT,
              [
                [0, 1, 9],
                [11, 1, 4, 0.9],
              ],
              { low: 28 },
            ),
          )
          on([7], (o) =>
            low("sub", o, NIGHT, [[0, 1, 15]], { low: 28, g: 0.7 }),
          )
        },
      },
      "piano chords": {
        ...{ level: -9, rough: 0.8, hall: 0.6 },
        play: () =>
          on([1, 3, 5, 6, 7, 9, 10], (o) =>
            chop("piano", o, NIGHT, "x.....o.........", {
              low: 62,
              count: 4,
              long: 7,
            }),
          ),
      },
      choir: {
        ...{ level: -9, hall: 1 },
        play: () =>
          on([5, 6, 7, 9, 10], (o) =>
            pad("choir", o, NIGHT, { low: 59, count: 3 }),
          ),
      },
      "bells far off": {
        ...{ level: -14, hall: 1 },
        play: () =>
          on([1, 4, 6, 7, 9, 11], (o) =>
            arp("celesta", o, NIGHT, {
              low: 79,
              order: [2, -1, -1, 0, -1, -1, 3, -1, -1, -1, 1],
              pan: 0.5,
            }),
          ),
      },
      shaker: {
        level: -15,
        play: () => on([4, 5, 9, 10], (o) => beat("shaker", o, P, "x-o-")),
      },
      "scratches and cymbals": {
        ...{ level: -11, hall: 0.4 },
        play: () => {
          on([2, 4, 8, 10], (o) => {
            play.scratch(o - 8, 8, 4)
            play.crash(o)
          })
          on([2, 8], (o) => play.swell(o, 32))
        },
      },
      "the needle": {
        ...{ level: -20, hall: 0 },
        play: () => {
          for (let i = 0; i < 12; i += 2) play.crackle(i * P, 2 * P)
        },
      },
    }
  },
}
