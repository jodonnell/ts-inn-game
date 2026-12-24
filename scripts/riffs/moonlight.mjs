/*
 * The first movement of Beethoven's "Moonlight" with no rooms left: the triplets go on as
 * ever, and under them a slow beat, an organ and a choir. A step is a triplet here, and
 * a bar has twelve.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of four bars */
const P = 48
const OPENS = chords("C#m:12 C#m/B:12 A:6 D/F#:6 G#7:3 C#m/G#:3 G#7:6", P)
const KNOCKS = chords("C#m:12 G#7/D#:12 C#m:6 F#m:6 E/B:6 B7:6", P)
const WAITS = chords("E:12 A:6 D/F#:6 C#m/G#:6 G#7:6 G#7:12", P)
const ASKS = chords("Amaj7:12 B6:12 G#m7:12 C#m:12", P)
const NO = chords("F#m7:12 D/F#:12 C#m/G#:6 G#7:6 G#7b9:12", P)
const KNOCK = "G#4:9 G#4:2.25 G#4:0.75"
const TUNES = new Map([
  [OPENS, []],
  [KNOCKS, tune(`${KNOCK} ${KNOCK} G#4:6 A4:6 G#4:6 F#4:3 B4:3`, P)],
  [WAITS, tune("E4:12 C#5:6 A4:6 G#4:6 C5:6 G#4:9 G#4:2.25 G#4:0.75", P)],
  // Ours, not Beethoven's
  [ASKS, tune("E5:8 C#5:4 D#5:8 B4:4 B4:6 D#5:6 C#5:12", P)],
  [NO, tune("A4:6 C#5:6 F#5:8 D5:4 C#5:6 C5:6 D#5:6 C5:6", P)],
])
const FORM = [OPENS, KNOCKS, WAITS, ASKS, NO, OPENS, ASKS, NO, KNOCKS, WAITS]

export default {
  title: "Moonlight, No Vacancy",
  after: "Beethoven: Piano Sonata No. 14, first movement",
  about:
    "The famous triplets over a slow, heavy beat, with organ and choir. For a storm at night.",
  ...{ bpm: 50, steps: FORM.length * P, phrase: P, hall: 3 },
  layers({ play, line, pad, arp, low, chop, beat, inner, roll }) {
    const on = (phrases, f) =>
      phrases.forEach((i) => f(i * P, FORM[i], TUNES.get(FORM[i])))
    const ALL = FORM.map((_, i) => i)
    const BEATS = [2, 3, 4, 6, 7, 8, 9]
    const LOUD = [3, 4, 6, 7, 8]
    return {
      "piano triplets": {
        ...{ level: -2, hall: 0.4 },
        play: () =>
          on(ALL, (o, list) =>
            arp("piano", o, list, {
              low: 56,
              order: [0, 1, 2],
              long: 2.2,
              pan: -0.15,
            }),
          ),
      },
      "piano tune": {
        ...{ level: 0, hall: 0.5 },
        play: () =>
          on([1, 2, 3, 4, 8, 9], (o, _, notes) => {
            line("piano", o, notes, 1.1, { up: 12, pan: 0.15 })
            line("piano", o, notes, 0.6, { pan: 0.15 })
          }),
      },
      violins: {
        ...{ level: -2, hall: 0.6 },
        play: () =>
          on([3, 4, 6, 7, 8], (o, _, notes) =>
            line("strings", o, notes, 1, { up: 12, pan: -0.4 }),
          ),
      },
      "string bed": {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([1, 2, 3, 4, 6, 7, 8, 9], (o, list) =>
            pad("strings", o, list, { low: 52, count: 4 }),
          ),
      },
      "restless violas": {
        ...{ level: -10, hall: 0.4 },
        // Two in the time of one, for those who can't sleep
        play: () =>
          on(LOUD, (o, list) =>
            arp("spiccato", o, list, {
              low: 61,
              order: [0, 1, 2, 3, 2, 1],
              every: 0.5,
              pan: 0.5,
            }),
          ),
      },
      "cello's own tune": {
        ...{ level: -5, hall: 0.5 },
        play: () =>
          on([2, 3, 4, 6, 7, 9], (o, list) =>
            inner("cello", o, list, { from: 52 }),
          ),
      },
      choir: {
        ...{ level: -7, hall: 1 },
        play: () =>
          on([4, 5, 6, 7, 8], (o, list) =>
            pad("choir", o, list, { low: 57, count: 4 }),
          ),
      },
      organ: {
        ...{ level: -10, hall: 0.8 },
        play: () =>
          on([5, 6, 7, 8], (o, list) => {
            pad("organ", o, list, { low: 52, count: 4 })
            low("organ", o, list, [[0, 1, 6]], { every: 6, low: 36 })
          }),
      },
      harp: {
        ...{ level: -12, hall: 0.6 },
        play: () =>
          on([1, 3, 4, 6, 7, 9], (o, list) =>
            arp("harp", o, list, {
              low: 61,
              order: [5, 4, 3, 2, 1, 0, 1, 2, 3, 4, 5, 6],
              every: 0.5,
              long: 3,
              pan: 0.6,
            }),
          ),
      },
      "glass and rain": {
        ...{ level: -14, hall: 0.9 },
        play: () =>
          on(ALL, (o, list) =>
            arp("celesta", o, list, {
              low: 80,
              order: [2, -1, -1, 0, -1, 1, -1, 3, -1, -1],
              pan: -0.6,
            }),
          ),
      },
      rhodes: {
        level: -11,
        play: () =>
          on(BEATS, (o, list) =>
            chop("rhodes", o, list, "...x.o...x.o", {
              low: 57,
              count: 4,
              long: 1.6,
            }),
          ),
      },
      "horn calls": {
        ...{ level: -8, hall: 0.9 },
        play: () => {
          const CALL = tune(KNOCK, 12)
          on([5, 6, 7, 8], (o, list) => {
            low(
              "horn",
              o,
              list,
              [
                [0, 5, 5, 0.6],
                [6, 5, 3, 0.6],
                [9, 8, 2.25],
                [11.25, 8, 0.75],
              ],
              { every: 12, low: 40 },
            )
          })
          on([4, 9], (o) => line("horn", o + 36, CALL, 1, { up: -12 }))
        },
      },
      sub: {
        ...{ level: -2, cut: 25, hall: 0 },
        play: () => {
          on([0, 1, 5], (o, list) =>
            low("sub", o, list, [[0, 1, 2.9]], { every: 3, low: 28, g: 0.6 }),
          )
          on(BEATS, (o, list) =>
            low(
              "sub",
              o,
              list,
              [
                [0, 1, 4],
                [5, 1, 1, 0.7],
                [6, 1, 3],
                [9, 5, 2, 0.8],
                [11, "<", 1, 0.6],
              ],
              { every: 12, low: 28 },
            ),
          )
        },
      },
      kick: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () =>
          on(BEATS, (o) => beat("kick", o, P, "x....ox.....x.o..ox....-")),
      },
      snare: {
        ...{ level: -6, hall: 0.35 },
        play: () => {
          on(BEATS, (o) => beat("snare", o, P, "...x....-x.-"))
          on(LOUD, (o) => beat("clap", o, P, "...x.....x..", 0.7))
          roll("snare", 6 * P, 6, 0.8, 0.5)
          roll("snare", 3 * P, 3, 0.7, 0.5)
        },
      },
      "hats and tambourine": {
        level: -15,
        play: () => {
          on(BEATS, (o) => beat("hat", o, P, "x-oxo-x-oxoo"))
          on(LOUD, (o) => beat("shaker", o, P, "xoxoxo", 0.8, 0.5))
          on(LOUD, (o) => beat("tambourine", o, P, "...x.....x.o"))
        },
      },
      "thunder, bell and cymbals": {
        ...{ level: -10, cut: 30, hall: 0.8 },
        play: () => {
          on([3, 6, 8], (o) => {
            play.swell(o, 6)
            play.crash(o, 0.8)
            play.churchBell(o, 49, 8)
          })
          on([0, 5], (o) => play.churchBell(o, 61, 8, 0.7))
          roll("timpani", 6 * P, 12, 0.7, 0.5)
          roll("timpani", 8 * P, 6, 0.7, 0.5)
        },
      },
    }
  },
}
