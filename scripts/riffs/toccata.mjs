/*
 * Bach's Toccata and Fugue in D minor, moved to the boiler room: the organ says what it
 * has to say, and then the tune of the fugue runs over a break and a very low bass.
 */
import { chords, later, moved, playBreak, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
const CELLAR = chords("Dm:32 Gm:32 Bbmaj7:16 Gm7:16 Edim7:16 A7:16", P)
/** The stairs down: the organ alone, and the bass for the end of it */
const STAIRS = chords("Dm:64 A7:32 Dm:16 A7:16", P)
const CALLS = tune(
  `A5:1 G5:1 A5:14 r:4 G5:2 F5:2 E5:2 D5:2 C#5:4 | D5:16 r:16
   A4:1 G4:1 A4:14 r:4 E4:4 F4:4 C#4:4 | D4:16 r:16`,
  P,
)
const RUNS =
  "A4:1 G4:1 A4:1 F4:1 A4:1 E4:1 A4:1 D4:1 A4:1 C#4:1 A4:1 D4:1 A4:1 E4:1 A4:1 F4:1"
const FUGUE = tune(`${RUNS} ${RUNS}`, 32)
/** The fugue's tune, and again a fourth higher, for the first half of a round */
const SUBJECT = [...FUGUE, ...later(moved(FUGUE, 5), 32)]
// Ours
const LONG = tune(
  "D5:24 F5:8 | G5:24 Bb5:8 | A5:16 | G5:10 F5:6 | E5:8 G5:8 | C#5:8 E5:8",
  P,
)

export default {
  title: "Toccata in the Boiler Room",
  after: "Bach: Toccata and Fugue in D minor",
  about:
    "Haunted organ, then the fugue at full speed over a break and a filthy bass. For when the power goes out.",
  ...{ bpm: 170, steps: 12 * P, phrase: P, swing: 0.04, hall: 3 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner, roll } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    const FAST = [2, 3, 4, 5, 7, 8, 9, 10]
    const CALM = [0, 1, 6, 11]
    /** The subject, and what the hands do once it is over */
    const runs = (inst, rounds, up, from, pan) =>
      on(rounds, (o) => {
        line(inst, o, SUBJECT, 1, { up, pan })
        for (const { at, steps, name } of CELLAR.slice(2))
          arp(inst, o + at, chords(`${name}:${steps}`), {
            low: from,
            order: [3, 0, 2, 0, 1, 0, 2, 0],
            pan,
          })
      })
    return {
      "the break": {
        ...{ level: 1.5, leads: 0.55, cut: 35, rough: 1.5, hall: 0.12 },
        play: () =>
          on(FAST, (o, i) =>
            playBreak(kit, o, 8, {
              cymbal: [4, 5, 9, 10].includes(i) ? "ride" : "oldHat",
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
      "organ, calling": {
        ...{ level: -1, hall: 0.9 },
        play: () =>
          on([0, 6], (o) => {
            line("organ", o, CALLS)
            line("organ", o, CALLS, 0.8, { up: -12 })
          }),
      },
      "organ, running": {
        ...{ level: -3, hall: 0.4 },
        play: () => runs("organ", [1, 3, 5, 8, 10], 0, 57, -0.25),
      },
      "harpsichord, chopped": {
        ...{ level: -5, rough: 1.4, hall: 0.25 },
        play: () => runs("harpsichord", [2, 3, 4, 7, 9, 10], 12, 69, 0.3),
      },
      "violins, chasing": {
        ...{ level: -6, hall: 0.4 },
        play: () => runs("violinsShort", [4, 5, 9, 10], 12, 69, 0.5),
      },
      "organ, holding on": {
        ...{ level: -9, hall: 0.9 },
        play: () =>
          on([1, 4, 5, 9, 10, 11], (o) =>
            pad("organ", o, CELLAR, { low: 53, count: 4 }),
          ),
      },
      "violins, high and slow": {
        ...{ level: -3, hall: 0.8 },
        play: () => {
          on([5, 8, 10], (o) => line("violins", o, LONG, 1, { pan: -0.3 }))
          on([10], (o) => line("violins", o, LONG, 0.7, { up: 12, pan: 0.3 }))
        },
      },
      "cellos, held": {
        ...{ level: -7, hall: 0.5 },
        play: () =>
          on([3, 4, 5, 8, 9, 10], (o) =>
            inner("celli", o, CELLAR, { from: 53 }),
          ),
      },
      growl: {
        ...{ level: -3, cut: 70, rough: 0.8, hall: 0.05 },
        play: () =>
          on(FAST, (o) =>
            low(
              "growl",
              o,
              CELLAR,
              [
                [0, 1, 3],
                [3, 1, 3, 0.8],
                [7, 8, 1, 0.7],
                [8, 1, 2, 0.8],
                [11, 1, 4],
              ],
              { low: 38 },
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
              CELLAR,
              [
                [0, 1, 6],
                [8, 1, 2, 0.8],
                [11, 1, 4, 0.9],
              ],
              { low: 28 },
            ),
          )
          on([0, 6], (o) =>
            low("sub", o, STAIRS, [[0, 1, 30]], { every: 32, low: 28, g: 0.8 }),
          )
        },
      },
      choir: {
        ...{ level: -8, hall: 1 },
        play: () =>
          on([1, 5, 8, 9, 10, 11], (o) =>
            pad("choir", o, CELLAR, { low: 57, count: 3 }),
          ),
      },
      "brass, in a bad mood": {
        ...{ level: -8, hall: 0.5 },
        play: () =>
          on([4, 9, 10], (o) =>
            chop("brass", o, CELLAR, "x..x..........x. ................", {
              low: 50,
              count: 4,
              long: 2,
            }),
          ),
      },
      "dripping pipes": {
        ...{ level: -14, hall: 1 },
        play: () =>
          on([...CALM, 3, 8], (o, i) =>
            arp("celesta", o, i % 6 ? CELLAR : STAIRS, {
              low: 81,
              order: [0, -1, -1, -1, 2, -1, -1, -1, -1, 1, -1],
              pan: 0.6,
            }),
          ),
      },
      "bell, drum and scratches": {
        ...{ level: -9, cut: 30, hall: 0.8 },
        play: () => {
          on([0, 6], (o) => play.churchBell(o, 50, 8))
          on([2, 7], (o) => {
            roll("timpani", o, 32, 0.7)
            play.swell(o, 32)
          })
          on([2, 4, 7, 9], (o) => play.crash(o))
          on([4, 5, 9], (o) => play.scratch(o - 6, 6, 3))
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
