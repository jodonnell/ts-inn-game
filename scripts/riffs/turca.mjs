/*
 * Mozart's Rondo alla Turca with the Turkish band that he only had a piano for: drums,
 * a saz, reeds that hurt a little, and in the middle a long smoke behind the laundry.
 */
import { chords, stretched, tune } from "../orchestra.mjs"

/** Steps in a round of eight short bars */
const P = 64
/** Each tune begins half a bar before the round does. */
const PICKUP = 4
const TUNES = {
  rondo: [
    "B4:1 A4:1 G#4:1 A4:1",
    `C5:4 D5:1 C5:1 B4:1 C5:1 | E5:4 F5:1 E5:1 D#5:1 E5:1
     B5:1 A5:1 G#5:1 A5:1 B5:1 A5:1 G#5:1 A5:1 | C6:4 A5:2 C6:2
     B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 A5:2 | B5:2 A5:2 G5:2 F#5:2 | E5:4 r:4`,
    "Am:32 Em:16 B7:8 Em:4 E7:4",
  ],
  sunny: [
    "E5:2 F5:2",
    `G5:2 G5:2 A5:1 G5:1 F5:1 E5:1 | D5:4 E5:2 F5:2 | G5:2 G5:2 A5:1 G5:1 F5:1 E5:1
     D5:4 C5:2 D5:2 | E5:2 E5:2 F5:1 E5:1 D5:1 C5:1 | B4:4 C5:2 D5:2
     E5:2 E5:2 F5:1 E5:1 D5:1 C5:1 | B4:4 r:4`,
    "C:8 G:8 C:8 G:8 Am:8 E:8 Am:8 E7:8",
  ],
  march: [
    "A4:2 B4:2",
    `C#5:4 A4:2 B4:2 | C#5:2 B4:2 A4:2 G#4:2 | F#4:2 G#4:2 A4:2 B4:2 | G#4:2 E4:2 A4:2 B4:2
     C#5:4 A4:2 B4:2 | C#5:2 B4:2 A4:2 G#4:2 | F#4:2 B4:2 G#4:2 E4:2 | A4:4 r:4`,
    "A:16 D:4 Bm:4 E:8 A:16 Bm:4 E7:4 A:8",
  ],
}
const PARTS = Object.fromEntries(
  Object.entries(TUNES).map(([name, [before, notes, list]]) => [
    name,
    {
      notes: [
        ...tune(before, PICKUP).map(([s, m, l]) => [s - PICKUP, m, l]),
        ...tune(notes, P),
      ],
      list: chords(list, P),
    },
  ]),
)
// Half as fast, so it takes two rounds, over a bass that hardly moves
const SLOW = stretched(
  PARTS.rondo.notes.filter(([s]) => s >= 0),
  2,
)
const SMOKE = [0, P].map((from) => ({
  notes: SLOW.filter(([s]) => s >= from && s < from + P).map(([s, m, l]) => [
    s - from,
    m,
    l,
  ]),
  list: chords(from ? "Em:32 B7:16 Em:8 E7:8" : "Am:32 Am6:16 Am:16", P),
}))
const { rondo, sunny, march } = PARTS
const FORM = [
  rondo,
  rondo,
  sunny,
  rondo,
  march,
  march,
  ...SMOKE,
  sunny,
  rondo,
  march,
  march,
  rondo,
  rondo,
]
const END = FORM.length * P

export default {
  title: "Turkish Towels",
  after: "Mozart: Rondo alla Turca",
  about:
    "Janissary drums, saz, oboes and a funk bass. For days with more laundry than people.",
  ...{ bpm: 124, steps: END, phrase: P, hall: 1.3 },
  layers({ play, line, pad, arp, low, chop, beat, inner, roll }) {
    const on = (phrases, f) =>
      phrases.forEach((i) => f(i * P, FORM[i].list, FORM[i].notes, i))
    /** What begins before the first round comes at the end of the last one. */
    const lead = (inst, phrases, how, g = 1) =>
      on(phrases, (o, _, notes) =>
        notes.forEach(([s, m, l]) =>
          line(inst, (o + s + END) % END, [[0, m, l]], g, how),
        ),
      )
    const SMOKES = [6, 7]
    const MARCHES = [4, 5, 10, 11]
    const LAST = [12, 13]
    const DRUMS = [1, 2, 3, 4, 5, 8, 9, 10, 11, 12, 13]
    const FUNKY = [3, 4, 5, 9, 10, 11, 12, 13]
    return {
      piano: {
        level: 0,
        play: () => {
          lead("piano", [0, 1, 2, 3, 8, 9, 12, 13], { pan: -0.1 })
          lead("piano", MARCHES, { up: 12, pan: -0.1 }, 0.9)
          lead("piano", MARCHES, { pan: -0.1 }, 0.9)
        },
      },
      saz: {
        level: -3,
        play: () => {
          lead("saz", [1, 3, 6, 7, 9, 12, 13], { up: -12, pan: 0.35 })
          on(SMOKES, (o, list) =>
            arp("saz", o, list, {
              low: 57,
              order: [0, 0, 2, 0, 1, 0, 2, 1],
              pan: 0.35,
              g: 0.4,
            }),
          )
        },
      },
      oboes: {
        ...{ level: -5, hall: 0.35 },
        play: () => {
          lead("oboe", [3, 9, 12, 13], { pan: -0.4 })
          lead("oboe", SMOKES, { pan: -0.3 }, 1.2)
        },
      },
      piccolo: {
        level: -8,
        play: () => {
          lead("flute", [2, 8, 13], { up: 12, pan: 0.5 })
          lead("flute", MARCHES, { up: 24, pan: 0.5 })
        },
      },
      harpsichord: {
        level: -10,
        play: () =>
          on([0, 1, 2, 3, 8, 9, 12, 13], (o, list) =>
            arp("harpsichord", o, list, {
              low: 57,
              order: [0, 2, 1, 2],
              long: 1.4,
              pan: -0.5,
            }),
          ),
      },
      trumpets: {
        level: -4,
        play: () => {
          lead("trumpet", [5, 10, 11, 13], { long: 0.8, pan: 0.2 })
          on([3, 9, 12], (o, list) =>
            chop("trumpet", o, list, "......xx ....x...", {
              low: 64,
              long: 0.9,
            }),
          )
        },
      },
      "horns, held": {
        ...{ level: -8, hall: 0.4 },
        play: () =>
          on([4, 5, 8, 9, 10, 11, 12, 13], (o, list) =>
            inner("horn", o, list, { from: 57 }),
          ),
      },
      "brass stabs": {
        level: -8,
        play: () =>
          on([4, 5, 10, 11, 12, 13], (o, list) =>
            chop("brass", o, list, "x..x..x...x.x...", { low: 57, count: 4 }),
          ),
      },
      violins: {
        ...{ level: -8, hall: 0.35 },
        play: () => {
          on([2, 3, 5, 9, 10, 11, 12, 13], (o, list) =>
            arp("spiccato", o, list, {
              low: 64,
              order: [0, 1, 2, 3, 2, 1],
              pan: -0.6,
            }),
          )
          on(SMOKES, (o, list) =>
            pad("strings", o, list, { low: 57, count: 4 }),
          )
        },
      },
      cellos: {
        ...{ level: -8, hall: 0.35 },
        play: () =>
          on([2, 6, 7, 8, 11, 13], (o, list) =>
            arp("cello", o, list, {
              low: 45,
              order: [0, 2, 1, 2, 3, 2],
              every: 2,
              long: 0.9,
              pan: 0.4,
            }),
          ),
      },
      choir: {
        ...{ level: -11, hall: 0.8 },
        play: () =>
          on([5, 6, 7, 11, 13], (o, list) =>
            pad("choir", o, list, { low: 57, count: 3 }),
          ),
      },
      clav: {
        level: -11,
        play: () =>
          on(FUNKY, (o, list) =>
            chop("clav", o, list, "..xo..x. .xo.x.ox", { low: 60 }),
          ),
      },
      marimba: {
        level: -11,
        play: () =>
          on([1, 2, 4, 6, 7, 8, 10, 12, 13], (o, list) =>
            arp("marimba", o, list, {
              low: 69,
              order: [0, 2, 3, 1, 2],
              pan: 0.6,
            }),
          ),
      },
      bass: {
        ...{ level: -3, cut: 30, hall: 0 },
        play: () => {
          on([1, 2, 8], (o, list) =>
            low(
              "bass",
              o,
              list,
              [
                [0, 1, 2],
                [4, 5, 2, 0.8],
              ],
              { every: 8 },
            ),
          )
          on(FUNKY, (o, list) =>
            low("bass", o, list, [
              [0, 1, 2],
              [3, 8, 1, 0.8],
              [6, 1, 1],
              [8, 5, 2, 0.9],
              [11, 8, 1, 0.8],
              [14, 3, 1, 0.7],
              [15, "<", 1, 0.7],
            ]),
          )
          on(SMOKES, (o, list) =>
            low("bass", o, list, [
              [0, 1, 5],
              [6, 8, 1, 0.6],
              [7, 5, 1, 0.6],
              [10, 1, 4, 0.8],
            ]),
          )
        },
      },
      "big drum": {
        ...{ level: -4, cut: 30 },
        play: () => {
          on(DRUMS, (o) => beat("kick", o, P, "x...x..."))
          on([0, ...MARCHES, 13], (o) => beat("bigDrum", o, P, "x......."))
          on(SMOKES, (o) => beat("bigDrum", o, P, "x.....x...o....."))
        },
      },
      "goblet drum": {
        level: -7,
        play: () => {
          on([1, ...DRUMS.slice(1), ...SMOKES], (o) => {
            beat("dum", o, P, "x.......x...o...")
            beat("tek", o, P, "..x..-x.-..-x.-o")
          })
          on([4, 6, 10, 12], (o) => roll("tek", o, 8, 1.1, 0.5))
        },
      },
      snare: {
        level: -9,
        play: () => on(FUNKY, (o) => beat("snare", o, P, "..-.x.-x.-..x..-")),
      },
      "tambourine and cymbals": {
        ...{ level: -13, hall: 0.3 },
        play: () => {
          on([...DRUMS, ...SMOKES], (o) => beat("tambourine", o, P, "x-ox-ox-"))
          on([...MARCHES, 13], (o) =>
            beat("crash", o, P, "x.......o.......", 0.45),
          )
          on([1, 4, 8, 10, 12], (o) => play.swell(o, 8))
        },
      },
    }
  },
}
