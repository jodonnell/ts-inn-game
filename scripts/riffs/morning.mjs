/*
 * Grieg's Morning Mood in the sound of the later days: the children still snore for a rhythm
 * section, now on a dusty break of six, and the sun takes its time. A bar has twelve steps.
 */
import { chords, moved, stretched, tune } from "../orchestra.mjs"
import { SLEEPERS, snore } from "../snore.mjs"

const BAR = 12
/** Steps in a round of four bars */
const P = 4 * BAR
const SLEEPY = chords("Eadd9:12 C#m7:12 Amaj7:12 B7sus:12", P)
const HEAVY = chords("C#m7:12 A6:12 F#m7:12 G#m7:12", P)
const KNOWN = stretched(
  tune(
    `B4:1 G#4:1 F#4:1 E4:1 F#4:1 G#4:1 | B4:1 G#4:1 F#4:1 E4:1 F#4:0.5 G#4:0.5 F#4:0.5 G#4:0.5
     B4:1 G#4:1 B4:1 C#5:1 G#4:1 C#5:1 | B4:1 G#4:1 F#4:1 E4:3`,
    24,
  ),
  2,
)
// Ours, for who has had too much of the first day
const LONG = tune("G#5:10 E5:2 | C#5:8 E5:4 | A5:8 G#5:4 | F#5:8 D#5:4", P)
/** What woke nobody the evening before: Grieg again, in the wrong room */
const KING = stretched(tune("E3:1 F#3:1 G3:1 A3:1 B3:1 G3:1 B3:1 r:1", 8), 2)
const ROUNDS = 12
const PATTERN = {
  kick: "x....o..x... x....x...o..",
  snare: "......x...-. ...-..x..-.-",
  hat: "x.o.x.o.x.o.",
}

export default {
  title: "Morning Mood, Dusty",
  after: "Grieg: Morning Mood",
  about:
    "A sketch for the morning after. Snoring children, a hungover break in six, and strings as the sun comes up.",
  ...{ bpm: 66, steps: ROUNDS * P, phrase: P, hall: 2.8 },
  layers(kit) {
    const { play, line, pad, arp, low, chop, beat, inner, sample, roll } = kit
    const listOf = (i) => ([4, 5].includes(i) ? HEAVY : SLEEPY)
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, listOf(i), i))
    const ALL = Array.from({ length: ROUNDS }, (_, i) => i)
    /** All hold their breath while the king goes by. */
    const HUSH = 6
    const SNORING = ALL.filter((i) => i !== HUSH)
    const DRUMS = [2, 3, 4, 5, 7, 8, 9, 10]
    const SUN = [8, 9, 10]
    const sleeper = (name, at, g, pan) => {
      const samples = snore(SLEEPERS[name])
      return () =>
        on(SNORING, (o) => {
          for (let bar = 0; bar < 4; bar++)
            sample(name, o + bar * BAR + at, samples, g, pan)
        })
    }
    return {
      "the break": {
        ...{ level: 1, leads: 0.4, cut: 35, rough: 1.6, hall: 0.15 },
        play: () => {
          on(DRUMS, (o, _, i) => {
            beat("oldKick", o, P, PATTERN.kick)
            beat("oldSnare", o, P, PATTERN.snare)
            beat(i < 8 ? "oldHat" : "ride", o, P, PATTERN.hat, 0.8)
            if ([3, 5, 10].includes(i)) roll("highSnare", o + P, 3, 0.8, 0.5)
          })
        },
      },
      "child 1, deep": {
        ...{ level: -6, hall: 0.3 },
        play: sleeper("snuffler", 0, 1, -0.4),
      },
      "child 2, honking": {
        ...{ level: -8, hall: 0.3 },
        play: sleeper("honk", 6, 1, 0.35),
      },
      "child 3, whistling": {
        ...{ level: -11, hall: 0.4 },
        play: sleeper("whistler", 3, 1, 0.7),
      },
      rhodes: {
        ...{ level: -3, rough: 0.8, hall: 0.4 },
        play: () =>
          on([1, 2, 3], (o) => line("rhodes", o, KNOWN, 1, { long: 1.3 })),
      },
      "piano off the record": {
        ...{ level: -6, rough: 1.2, hall: 0.35 },
        play: () =>
          on(
            ALL.filter((i) => i !== HUSH),
            (o, list) =>
              chop("piano", o, list, "x...o...o...", {
                low: 54,
                count: 3,
                long: 3.6,
              }),
          ),
      },
      bassoon: {
        ...{ level: -4, hall: 0.4 },
        play: () =>
          on([2, 7], (o) =>
            line("bassoon", o, KNOWN, 1, { up: -12, pan: -0.15 }),
          ),
      },
      "the king, on tiptoe": {
        ...{ level: -3, hall: 0.6 },
        play: () =>
          on([HUSH], (o) => {
            line("pizz", o + 6, KING, 1.2)
            line("pizz", o + 27, KING, 1, { up: 12, pan: 0.4 })
          }),
      },
      "one violin": {
        ...{ level: -1, hall: 0.8 },
        play: () => {
          on([3, 11], (o) => line("solo", o, LONG, 1, { pan: -0.1 }))
          on([4, 5], (o) =>
            line(
              "solo",
              o,
              tune("E5:10 G#5:2 | C#5:8 E5:4 | A5:12 | G#5:8 B5:4", P),
              1,
              { pan: -0.1 },
            ),
          )
        },
      },
      "all the violins": {
        ...{ level: -1, hall: 0.7 },
        play: () => {
          on(SUN, (o) => line("violins", o, moved(KNOWN, 12), 1, { pan: -0.2 }))
          on([10], (o) => line("violins", o, LONG, 0.8, { up: 12, pan: 0.3 }))
        },
      },
      "violins adrift": {
        ...{ level: -11, hall: 0.7 },
        play: () =>
          on([5, 8, 9, 10], (o, list) =>
            arp("violinsShort", o, list, {
              low: 71,
              order: [2, 0, 1, -1, 0],
              pan: 0.6,
            }),
          ),
      },
      "violas, held": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([2, 3, 4, 5, 7, 8, 9, 10, 11], (o, list) =>
            pad("violas", o, list, { low: 56, count: 3 }),
          ),
      },
      "cellos, held": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([3, 4, 5, 7, 8, 9, 10], (o, list) =>
            inner("celli", o, list, { from: 53 }),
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
                [0, 1, 4],
                [5, 8, 1, 0.6],
                [8, 5, 3, 0.8],
                [11, "<", 1, 0.5],
              ],
              { every: BAR, low: 28 },
            )
            low(
              "sub",
              o,
              list,
              [
                [0, 1, 7, 0.5],
                [8, 5, 4, 0.4],
              ],
              { every: BAR, low: 28 },
            )
          }),
      },
      "sun through the blinds": {
        ...{ level: -12, hall: 1 },
        play: () =>
          on([0, 1, 4, 7, 8, 9, 10, 11], (o, list) =>
            arp("celesta", o, list, {
              low: 76,
              order: [0, -1, 2, -1, -1, 1, -1],
              pan: 0.5,
            }),
          ),
      },
      ghosts: {
        ...{ level: -11, hall: 1 },
        play: () =>
          on([4, 5, 9, 10], (o, list) =>
            pad("choir", o, list, { low: 59, count: 3 }),
          ),
      },
      "scratches and cymbals": {
        ...{ level: -13, hall: 0.5 },
        play: () => {
          for (const i of [2, 4]) play.scratch(i * P - 3, 3, 2)
          play.scratch(HUSH * P, 4, 1, 1.2)
          play.swell(8 * P, 12)
          play.crash(8 * P)
        },
      },
    }
  },
}
