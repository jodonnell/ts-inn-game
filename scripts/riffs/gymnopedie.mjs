/*
 * Satie's first Gymnopédie, twice: once as if nobody had come down to the lobby yet, and
 * once with all of them there, as a slow jazz waltz in the rain.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars of three beats */
const P = 96
const TUNE = [
  "r:48 r:4 F#5:4 A5:4 G5:4 F#5:4 C#5:4 B4:4 C#5:4 D5:4 A4:12",
  "F#4:48 r:4 F#5:4 A5:4 G5:4 F#5:4 C#5:4 B4:4 C#5:4 D5:4 A4:12",
  "C#5:12 F#5:12 E4:36 A4:4 B4:4 C5:4 E5:4 D5:4 B4:4 D5:4 C5:4 B4:4",
  "D5:20 r:4 E5:4 F5:4 G5:4 A5:4 C5:4 D5:4 E5:4 D5:4 B4:4 D5:24 G5:12",
  "F#5:12 B4:4 A4:4 B4:4 C#5:4 D5:4 E5:4 C#5:4 D5:4 E5:4 F#4:48",
].map((text) => tune(text, P))
const SWAYS =
  "Gmaj7:12 Dmaj7:12 Gmaj7:12 Dmaj7:12 Gmaj7:12 Dmaj7:12 Gmaj7:12 Dmaj7:12"
const FORM = [
  SWAYS,
  SWAYS,
  "F#m7:12 Bm7:12 Em7:12 Em7/A:12 A7sus:12 Am7:12 Em7:12 Am7:12",
  "D7:24 Dm7/G:12 Dm7:12 Em7:12 G6:24 Em7:12",
  "F#m7:12 Bm7:12 A7:12 A7/C#:12 Dmaj7:12 Gmaj7:12 Dmaj7:12 A7sus:12",
].map((text) => chords(text, P))
// Ours, for the second time round: it answers where Satie waits.
const ANSWERS = [
  "r:12 A5:6 F#5:6 D6:12 C#6:6 A5:6 r:48",
  "r:12 C#6:6 A5:6 B5:8 D6:4 C#6:12 r:48",
  "r:24 G5:4 B5:4 D6:4 E6:12 D6:12 r:36",
  "r:12 A5:4 C6:4 D6:4 r:48 B5:6 D6:6 r:12",
  "r:48 A5:4 C#6:4 F#6:4 E6:4 D6:4 B5:4 C#6:12 r:12",
].map((text) => tune(text, P))
const HALF = 5

export default {
  title: "Gymnopédie, Fully Booked",
  after: "Satie: Gymnopédie No. 1",
  about:
    "Starts as piano and rain-soaked strings, and ends as a whole lounge. For a slow, wet afternoon.",
  ...{ bpm: 92, steps: 10 * P, phrase: P, hall: 3.2 },
  layers({ play, line, pad, arp, low, chop, beat, inner }) {
    const on = (phrases, f) =>
      phrases.forEach((i) => f(i * P, FORM[i % HALF], i % HALF))
    const ALL = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]
    const LATER = [5, 6, 7, 8, 9]
    const SWUNG = [3, 4, 5, 6, 7, 8, 9]
    return {
      piano: {
        ...{ level: 0, hall: 0.4 },
        play: () =>
          on([0, 1, 2, 3, 4, 7, 8], (o, _, i) =>
            line("piano", o, TUNE[i], 1, { long: 1.3, pan: -0.1 }),
          ),
      },
      "left hand": {
        ...{ level: -6, hall: 0.35 },
        play: () =>
          on(ALL, (o, list) => {
            chop("piano", o, list, "....x.......", {
              low: 57,
              count: 4,
              long: 8,
              g: 0.8,
            })
          }),
      },
      flute: {
        ...{ level: -2, hall: 0.6 },
        play: () =>
          on([5, 6, 9], (o, _, i) =>
            line("flute", o, TUNE[i], 1, { pan: 0.2 }),
          ),
      },
      "violins with the tune": {
        ...{ level: -4, hall: 0.6 },
        play: () =>
          on([2, 3, 6, 7, 8, 9], (o, _, i) =>
            line("strings", o, TUNE[i], 1, { up: 12, pan: -0.45 }),
          ),
      },
      "vibraphone's answers": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([3, ...LATER], (o, _, i) =>
            line("vibraphone", o, ANSWERS[i], 1, { long: 1.5, pan: 0.4 }),
          ),
      },
      "string bed": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4, 5, 6, 7, 8, 9], (o, list) =>
            pad("strings", o, list, { low: 54, count: 4 }),
          ),
      },
      cello: {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([2, 3, 4, 6, 7, 8, 9], (o, list) =>
            inner("cello", o, list, { from: 54 }),
          ),
      },
      choir: {
        ...{ level: -10, hall: 0.9 },
        play: () =>
          on([4, 6, 7, 8, 9], (o, list) =>
            pad("choir", o, list, { low: 61, count: 3 }),
          ),
      },
      harp: {
        ...{ level: -9, hall: 0.5 },
        play: () =>
          on([1, 2, 4, 5, 6, 7, 8, 9], (o, list) =>
            arp("harp", o, list, {
              low: 50,
              order: [0, 1, 2, 3, 4, 5],
              every: 2,
              long: 4,
              pan: 0.5,
            }),
          ),
      },
      "drops of rain": {
        ...{ level: -13, hall: 0.8 },
        play: () =>
          on(ALL, (o, list) =>
            arp("celesta", o, list, {
              low: 78,
              order: [3, -1, 1, -1, -1, 2, -1, 0, -1, -1, 4, -1, 2, -1],
              pan: -0.6,
            }),
          ),
      },
      rhodes: {
        level: -10,
        play: () =>
          on(LATER, (o, list) =>
            chop("rhodes", o, list, "x.....o...x. ....x.....o.", {
              low: 59,
              count: 4,
              long: 4,
            }),
          ),
      },
      clarinet: {
        ...{ level: -7, hall: 0.4 },
        play: () =>
          on([4, 7, 8, 9], (o, list) =>
            arp("clarinet", o, list, {
              low: 57,
              order: [0, 2, 1, 3, 2, 1],
              every: 2,
              long: 0.95,
              pan: 0.3,
            }),
          ),
      },
      horns: {
        ...{ level: -10, hall: 0.7 },
        play: () =>
          on([7, 8, 9], (o, list) =>
            pad("horn", o, list, { low: 50, count: 2 }),
          ),
      },
      "double bass": {
        ...{ level: -4, cut: 30, hall: 0.1 },
        play: () => {
          on([0, 1, 2], (o, list) =>
            low("pizz", o, list, [[0, 1, 4]], { every: 12, low: 31, g: 1.4 }),
          )
          on(SWUNG, (o, list) => {
            low(
              "pizz",
              o,
              list,
              [
                [0, 1, 4],
                [4, 5, 3, 0.6],
                [8, 3, 3, 0.7],
                [11, "<", 1, 0.5],
              ],
              { every: 12, low: 31 },
            )
            low("sub", o, list, [[0, 1, 9, 0.35]], { every: 12, low: 31 })
          })
        },
      },
      "kick and brushes": {
        ...{ level: -9, cut: 30 },
        play: () => {
          on(LATER, (o) => beat("kick", o, P, "o.......-...", 0.7))
          on(SWUNG, (o) => beat("brush", o, P, "o...x.-.x.-."))
        },
      },
      "ride and shaker": {
        level: -16,
        play: () => {
          on(SWUNG, (o) => beat("hat", o, P, "x...x.o.x.o."))
          on([6, 7, 8, 9], (o) => beat("shaker", o, P, "o-x-o-o-x-o-"))
          on([5, 7, 9], (o) => play.swell(o, 16, 0.5))
        },
      },
      conga: {
        level: -13,
        play: () =>
          on([6, 7, 8, 9], (o) => {
            beat("conga", o, P, "x.....x...o.")
            beat("highConga", o, P, "...o....x..-")
          }),
      },
    }
  },
}
