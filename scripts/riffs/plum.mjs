/*
 * Tchaikovsky's Sugar Plum Fairy on the night shift: a celesta that creeps about over a
 * beat at half its speed, and a choir that has heard something downstairs.
 */
import { chords, tune } from "../orchestra.mjs"

/** Steps in a round of eight short bars */
const P = 64
const FAIRY = tune(
  `r:2 G6:1 E6:1 G6:2 F#6:2 D#6:2 E6:2 D6:1 D6:1 D6:2
   C#6:1 C#6:1 C#6:2 C6:1 C6:1 C6:2 B5:1 E6:1 C6:1 E6:1 B5:2 r:2
   r:2 G6:1 E6:1 G6:2 F#6:2 D#6:2 E6:2 B5:1 B5:1 B5:2
   A#5:1 A#5:1 A#5:2 A5:1 A5:1 A5:2 G5:1 B5:1 F#5:1 B5:1 E5:2 r:2`,
  P,
)
const CREEPS = chords(
  `Em:8 B7:2 Em:2 G/D:4 A7/C#:4 C6:4 Am6/C:2 Em/B:2 B7:4
   Em:8 B7:2 Em:2 G:4 F#7/A#:4 Am6:4 Em:2 B7:2 Em:4`,
  P,
)
// Ours: down the stairs a step at a time, with the first bars drawn out
const STAIRS = chords("Em:16 Em/D:8 A7/C#:8 Cmaj7:16 Am6:8 B7:8", P)
const LONG = tune(
  "r:4 G5:4 F#5:4 E5:4 D5:6 E5:2 C#5:8 B4:4 E5:4 G5:4 B5:4 A5:4 F#5:4 D#5:4 B4:4",
  P,
)
const TRAP = "x.......x..x.... x......x..x.....".replace(" ", "")

export default {
  title: "Sugar Plum Night Shift",
  after: "Tchaikovsky: Dance of the Sugar Plum Fairy",
  about:
    "Celesta, bass clarinet and a very heavy beat. For creeping about after midnight.",
  ...{ bpm: 78, steps: 9 * P, phrase: P, hall: 2.4 },
  layers({ play, line, pad, arp, low, chop, beat, inner, roll }) {
    const on = (phrases, f) => phrases.forEach((i) => f(i * P, i))
    const TUNES = [0, 1, 2, 3, 6, 7, 8]
    const LOW = [4, 5]
    const HEAVY = [2, 3, 5, 6, 7]
    const chordsAt = (i) => (LOW.includes(i) ? STAIRS : CREEPS)
    return {
      celesta: {
        ...{ level: 0, hall: 0.5 },
        play: () => {
          on(TUNES, (o) => line("celesta", o, FAIRY))
          on(LOW, (o) =>
            arp("celesta", o, STAIRS, {
              low: 76,
              order: [0, 2, 1, 3, 2, 4, 3, 1],
              pan: 0.4,
              g: 0.6,
            }),
          )
        },
      },
      "music box": {
        ...{ level: -9, hall: 0.5 },
        play: () =>
          on([1, 2, 3, 6, 7], (o) =>
            arp("musicBox", o, CREEPS, { low: 71, order: [0, 2, 1, 2] }),
          ),
      },
      "plucked strings": {
        level: -5,
        play: () => {
          on([0, 1, 2, 3, 6, 7, 8], (o) => {
            low("pizz", o, CREEPS, [[0, 1, 2]], { every: 4, low: 40 })
            chop("pizz", o, CREEPS, "..x.", { low: 55 })
          })
        },
      },
      "bass clarinet": {
        ...{ level: -4, hall: 0.4 },
        // It slides down where the tune holds its breath.
        play: () => {
          const DOWN = tune("E4:1 D4:1 C4:1 B3:1 A#3:1 A3:1 G3:1 F#3:1", 8)
          on([1, 2, 3, 6, 7, 8], (o) => {
            line("clarinet", o + 24, DOWN.slice(0, 7), 1, { up: -5, pan: 0.45 })
            low("clarinet", o, CREEPS, [[0, 8, 3]], {
              every: 8,
              low: 40,
              g: 0.7,
            })
            line("clarinet", o + 56, DOWN.slice(0, 7), 0.9, {
              up: -12,
              pan: 0.45,
            })
          })
        },
      },
      cellos: {
        level: -2,
        play: () => {
          on(LOW, (o) => line("cello", o, LONG, 1, { up: -12, pan: 0.2 }))
          on([3, 6, 7], (o) => inner("cello", o, CREEPS, { from: 52, g: 0.8 }))
        },
      },
      violins: {
        ...{ level: -6, hall: 0.5 },
        play: () => {
          on([5], (o) => line("strings", o, LONG, 1, { pan: -0.4 }))
          on([2, 3, 6, 7], (o) =>
            chop("spiccato", o, CREEPS, "x.oox.o.", { low: 64 }),
          )
        },
      },
      "trembling strings": {
        ...{ level: -12, hall: 0.5 },
        play: () =>
          on([3, 4, 5, 7], (o, i) =>
            arp("spiccato", o, chordsAt(i), {
              low: 71,
              order: [0, 0, 1, 1],
              every: 0.5,
              pan: 0.6,
            }),
          ),
      },
      choir: {
        ...{ level: -7, hall: 0.9 },
        play: () =>
          on([2, 4, 5, 6, 7], (o, i) =>
            pad("choir", o, chordsAt(i), { low: 57, count: 4 }),
          ),
      },
      harp: {
        ...{ level: -11, hall: 0.5 },
        play: () =>
          on([1, 3, 4, 5, 7], (o, i) =>
            arp("harp", o, chordsAt(i), {
              low: 52,
              order: [0, 1, 2, 3, 4, 5, 4, 3, 2, 1, 2, 3, 2, 1, 0, 1],
              long: 3,
              pan: -0.5,
            }),
          ),
      },
      flutes: {
        ...{ level: -9, hall: 0.6 },
        play: () => {
          on([5], (o) =>
            arp("flute", o, STAIRS, {
              low: 79,
              order: [2, 1, 0, 1],
              every: 1,
              long: 0.9,
              pan: 0.5,
            }),
          )
          on([3, 6, 7], (o) =>
            line("flute", o, FAIRY, 1, { up: -12, pan: -0.5 }),
          )
        },
      },
      "low horns": {
        ...{ level: -7, hall: 0.6 },
        play: () =>
          on([5, 6, 7], (o, i) =>
            low(
              "horn",
              o,
              chordsAt(i),
              [
                [0, 1, 3],
                [3, 1, 1, 0.8],
                [4, 5, 4, 0.8],
              ],
              { every: 8, low: 40 },
            ),
          ),
      },
      sub: {
        ...{ level: -2, hall: 0, cut: 25 },
        play: () =>
          on([2, 3, 4, 5, 6, 7], (o, i) =>
            low(
              "sub",
              o,
              chordsAt(i),
              i === 4
                ? [[0, 1, 7]]
                : [
                    [0, 1, 5],
                    [7, 1, 1, 0.8],
                    [8, 1, 3],
                    [11, 8, 1, 0.7],
                    [12, 1, 3],
                  ],
              { every: i === 4 ? 8 : 16 },
            ),
          ),
      },
      kick: {
        ...{ level: -4, hall: 0, cut: 30 },
        play: () => on(HEAVY, (o) => beat("kick", o, P, TRAP)),
      },
      "snare and claps": {
        level: -6,
        play: () =>
          on(HEAVY, (o) => {
            beat("snare", o, P, "........x.......", 1)
            beat("clap", o, P, "........x......-", 0.9)
            beat("snare", o, P, "...-..-....-..-.", 0.5)
          }),
      },
      "restless hats": {
        level: -14,
        play: () =>
          on([2, 3, 4, 5, 6, 7], (o) => {
            beat("hat", o, P, "xoxoxo.oxoxox.oo")
            for (const s of [13, 29, 45, 60])
              beat("hat", o + s, 2, "xoxoxoxo", 0.8, 0.25)
          }),
      },
      "clock and blocks": {
        level: -14,
        play: () => {
          on([0, 1, 2, 3, 4, 5, 6, 7, 8], (o) => {
            beat("tick", o, P, "x...o...")
            beat("lowBlock", o, P, "......x.....x...", 0.5)
          })
        },
      },
      "church bell and cymbals": {
        ...{ level: -11, hall: 0.8 },
        play: () => {
          on([2, 4, 5, 7], (o) => play.churchBell(o, 52, 8))
          on([2, 5, 6, 7], (o) => play.swell(o, 12))
          roll("bigDrum", 5 * P, 16, 0.6)
        },
      },
    }
  },
}
