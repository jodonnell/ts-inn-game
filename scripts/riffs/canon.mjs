/*
 * Pachelbel's Canon in D, overbooked: three violins that really do play in canon, two
 * chords' worth of disco under them, and more guests at every round of the bass.
 */
import { chords, later, moved, tune } from "../orchestra.mjs"

/** Steps in a round of the bass */
const P = 64
const GROUND = chords("D:8 A:8 Bm:8 F#m:8 G:8 D:8 G:8 A:8", P)
/** The same with more colour, for who comps */
const RICH = chords("Dadd9:8 A7:8 Bm7:8 F#m7:8 G6:8 D/F#:8 Em7:8 A7:8", P)
// What the violins play, as Pachelbel has it, but for the last
const ROUNDS = [
  "F#5:8 E5:8 D5:8 C#5:8 B4:8 A4:8 B4:8 C#5:8",
  "D5:8 C#5:8 B4:8 A4:8 G4:8 F#4:8 G4:8 E4:8",
  "D4:4 F#4:4 A4:4 G4:4 F#4:4 D4:4 F#4:4 E4:4 D4:4 B3:4 D4:4 A4:4 G4:4 B4:4 A4:4 G4:4",
  "F#4:4 D4:4 E4:4 C#5:4 D5:4 F#5:4 A5:4 A4:4 B4:4 G4:4 A4:4 F#4:4 D4:4 D5:4 D5:4 C#5:4",
  `D5:2 C#5:2 D5:2 D4:2 C#4:2 A4:2 E4:2 F#4:2 D4:2 D5:2 C#5:2 B4:2 C#5:2 F#5:2 A5:2 B5:2
   G5:2 F#5:2 E5:2 G5:2 F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 G4:2 F#4:2 E4:2 G4:2 F#4:2 E4:2`,
  `A5:2 F#5:1 G5:1 A5:2 F#5:1 G5:1 A5:1 A4:1 B4:1 C#5:1 D5:1 E5:1 F#5:1 G5:1
   F#5:2 D5:1 E5:1 F#5:2 F#4:1 G4:1 A4:1 B4:1 A4:1 G4:1 A4:1 F#4:1 G4:1 A4:1
   G4:2 B4:1 A4:1 G4:2 F#4:1 E4:1 F#4:1 E4:1 D4:1 E4:1 F#4:1 G4:1 A4:1 B4:1
   G4:2 B4:1 A4:1 B4:2 C#5:1 D5:1 A4:1 B4:1 C#5:1 D5:1 E5:1 F#5:1 G5:1 A5:1`,
  `D5:3 D5:3 F#5:2 E5:3 E5:3 C#5:2 D5:3 D5:3 F#5:2 C#5:3 C#5:3 A4:2
   B4:3 B4:3 D5:2 A4:3 A4:3 D5:2 B4:3 B4:3 G5:2 E5:3 C#5:3 A5:2`,
].map((text) => tune(text, P))
const ORDER = [0, 1, 2, 3, 4, 5, 6, 0, 5]
const FUNK = [
  [0, 1, 2],
  [3, 1, 1, 0.7],
  [4, 8, 1, 0.8],
  [6, 5, 1, 0.8],
  [7, "<", 1, 0.6],
]

export default {
  title: "Canon, Overbooked",
  after: "Pachelbel: Canon in D",
  about:
    "Three violins in canon over a disco bass. Sunny, for a day that goes well.",
  ...{ bpm: 100, steps: 12 * P, phrase: P, swing: 0.08 },
  layers({ play, line, pad, arp, low, chop, beat, inner, roll }) {
    const on = (phrases, f) => phrases.forEach((i) => f(i * P, i))
    /** One of the violins, so many rounds after the first */
    const violin = (inst, behind, how) => () =>
      ORDER.forEach((round, i) => {
        const at = i + 1 + behind
        if (at < 12) line(inst, at * P, ROUNDS[round], 1, how)
      })
    const DANCES = [3, 4, 5, 6, 7, 9, 10, 11]
    return {
      "violin 1": {
        level: 0,
        hall: 0.4,
        play: violin("strings", 0, { pan: -0.5 }),
      },
      "violin 2": {
        level: -1.5,
        hall: 0.4,
        play: violin("strings", 1, { pan: 0.05 }),
      },
      "violin 3": {
        level: -2,
        hall: 0.4,
        play: violin("strings", 2, { pan: 0.55 }),
      },
      "plucked bass": {
        ...{ level: -5, cut: 30 },
        play: () =>
          on([0, 1, 2, 8], (o) =>
            low("pizz", o, GROUND, [[0, 1, 4]], { every: 8, low: 38 }),
          ),
      },
      bass: {
        ...{ level: -2, hall: 0, cut: 30 },
        play: () =>
          on(DANCES, (o) => low("bass", o, GROUND, FUNK, { every: 8 })),
      },
      harpsichord: {
        level: -9,
        play: () =>
          on([0, 1, 2, 3, 4, 7, 8, 9, 10, 11], (o) =>
            arp("harpsichord", o, GROUND, {
              ...{
                low: 57,
                order: [0, 2, 1, 2, 3, 2, 1, 2],
                long: 1.6,
                pan: -0.3,
              },
            }),
          ),
      },
      harp: {
        level: -10,
        play: () =>
          on([1, 2, 5, 6, 8, 9, 10], (o) =>
            arp("harp", o, RICH, {
              ...{
                low: 50,
                order: [0, 1, 2, 3, 4, 5, 6, 7],
                long: 3,
                pan: 0.45,
              },
            }),
          ),
      },
      rhodes: {
        level: -9,
        play: () =>
          on([3, 4, 5, 6, 7, 9, 10, 11], (o) =>
            chop("rhodes", o, RICH, "x..o..x.", {
              low: 57,
              count: 4,
              long: 2.5,
            }),
          ),
      },
      clav: {
        level: -12,
        play: () =>
          on([5, 6, 7, 10, 11], (o) =>
            chop("clav", o, RICH, "..x-.o.x", { low: 62 }),
          ),
      },
      "horns, held": {
        ...{ level: -8, hall: 0.5 },
        play: () =>
          on([4, 5, 6, 7, 9, 10, 11], (o) =>
            inner("horn", o, RICH, { from: 57 }),
          ),
      },
      cellos: {
        ...{ level: -7, hall: 0.4 },
        play: () => {
          // The ground alone, before anybody else is up
          on([0, 1], (o) =>
            low("cello", o, GROUND, [[0, 1, 8]], { every: 8, low: 38 }),
          )

          on([2, 3, 6, 7, 10], (o) =>
            line("cello", o, moved(ROUNDS[(o / P) % 2], -12), 1, { pan: 0.3 }),
          )
        },
      },
      choir: {
        ...{ level: -9, hall: 0.8 },
        play: () =>
          on([6, 7, 8, 10, 11], (o) =>
            pad("choir", o, GROUND, { low: 60, count: 3 }),
          ),
      },
      glockenspiel: {
        ...{ level: -13, hall: 0.6 },
        play: () => {
          on([2, 7, 8], (o) => line("glockenspiel", o, moved(ROUNDS[0], 12)))
          // The ground itself, twice as high and twice as late as it should be
          on([5, 6, 10, 11], (o) =>
            arp("glockenspiel", o, GROUND, {
              low: 81,
              order: [2, -1, 1, 0],
              every: 2,
            }),
          )
        },
      },
      trumpets: {
        level: -7,
        play: () =>
          on([7, 10, 11], (o) => {
            chop("trumpet", o, RICH, "...... x. ....x.x.", {
              low: 67,
              long: 1.2,
            })
            line("trumpet", o, later(tune("A5:3 F#5:3 A5:2", 8), 56), 0.8)
          }),
      },
      kick: {
        ...{ level: -4, hall: 0, cut: 30 },
        play: () => on(DANCES, (o) => beat("kick", o, P, "x...")),
      },
      "claps and snare": {
        level: -7,
        play: () => {
          on(DANCES, (o) => {
            beat("snare", o, P, "....x..-.-..x...")
            if (o > 4 * P) beat("clap", o, P, "....x.......x...", 0.7)
          })
          on([3, 9], (o) => roll("snare", o, 8, 0.8))
          beat("clap", 8 * P, P, "....x.......x.o.")
        },
      },
      "hats and tambourine": {
        level: -14,
        play: () =>
          on(DANCES, (o) => {
            beat("hat", o, P, "x-o-")
            beat("openHat", o, P, "..x.", 0.7)
            beat("tambourine", o, P, "x-o-x-oo", 0.6)
          }),
      },
      cymbals: {
        ...{ level: -13, hall: 0.4 },
        play: () =>
          on([3, 5, 7, 9, 10], (o) => {
            play.swell(o, 16)
            play.crash(o)
          }),
      },
    }
  },
}
