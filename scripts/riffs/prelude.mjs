/*
 * Bach's first Prelude, which is nothing but chords, one note at a time. So everybody can
 * have a go at them: marimbas that drift out of step, strings, and in the end a breakbeat.
 */
import { midi } from "../orchestra.mjs"

/** Bach's five notes of each bar, from the lowest up */
const BARS = `
  C4 E4 G4 C5 E5 | C4 D4 A4 D5 F5 | B3 D4 G4 D5 F5 | C4 E4 G4 C5 E5
  C4 E4 A4 E5 A5 | C4 D4 F#4 A4 D5 | B3 D4 G4 D5 G5 | B3 C4 E4 G4 C5
  A3 C4 E4 G4 C5 | D3 A3 D4 F#4 C5 | G3 B3 D4 G4 B4 | G3 Bb3 E4 G4 C#5
  F3 A3 D4 A4 D5 | F3 Ab3 D4 F4 B4 | E3 G3 C4 G4 C5 | E3 F3 A3 C4 F4
  D3 F3 A3 C4 F4 | G2 D3 G3 B3 F4 | C3 E3 G3 C4 E4 | C3 G3 Bb3 C4 E4
  F2 F3 A3 C4 E4 | F#2 C3 A3 C4 Eb4 | Ab2 F3 B3 C4 D4 | G2 F3 G3 B3 D4
  G2 E3 G3 C4 E4 | G2 D3 G3 C4 F4 | G2 D3 G3 B3 F4 | G2 Eb3 A3 C4 F#4
  G2 E3 G3 C4 G4 | G2 D3 G3 C4 F4 | G2 D3 G3 B3 F4 | C2 C3 G3 C4 E4`
  .match(/[A-G][#b]?\d/g)
  .map(midi)
  .reduce(
    (bars, m, i) => (i % 5 ? bars.at(-1).push(m) : bars.push([m]), bars),
    [],
  )
/** Steps in a bar, and in a round of four of them */
const BAR = 16
const P = 4 * BAR
const ROUNDS = 16
const barsOf = (round) => BARS.slice((round % 8) * 4, (round % 8) * 4 + 4)
/** As the chords of a round, for the others */
const listOf = (round) =>
  barsOf(round).map((notes, i) => ({
    ...{ name: `bar ${i}`, at: i * BAR, steps: BAR },
    tones: [...new Set(notes.map((m) => m % 12))],
    bass: notes[0] % 12,
  }))
/** Up by octaves, until it is no lower than that: Bach's hands end up far down. */
const raised = (m, low) => m + 12 * Math.max(0, Math.ceil((low - m) / 12))

export default {
  title: "Prelude to a Clean Floor",
  after: "Bach: Prelude in C, BWV 846",
  about:
    "Marimbas that drift out of step, strings, and a breakbeat. Bright and busy, for mopping up.",
  ...{ bpm: 112, steps: ROUNDS * P, phrase: P, swing: 0.06, hall: 2.2 },
  layers({ play, pad, arp, low, chop, beat, inner, roll }) {
    const from = (first, but = []) =>
      Array.from({ length: ROUNDS - first }, (_, i) => first + i).filter(
        (i) => !but.includes(i),
      )
    const on = (rounds, f) =>
      rounds.forEach((i) => f(i * P, listOf(i), barsOf(i)))
    /** Each bar of some rounds */
    const bars = (rounds, f) =>
      on(rounds, (o, _, all) =>
        all.forEach((notes, i) => f(o + i * BAR, notes)),
      )
    const BREAK = [8]
    const BEATS = from(5, BREAK)
    return {
      "piano, as Bach has it": {
        ...{ level: -2, hall: 0.35 },
        play: () =>
          bars(from(0), (o, notes) => {
            for (const half of [0, 8])
              [0, 1, 2, 3, 4, 2, 3, 4].forEach((k, i) =>
                play.piano(
                  o + half + i,
                  notes[k],
                  i < 2 ? 8 - i : 1.4,
                  i ? 0.85 : 1,
                  -0.2,
                ),
              )
          }),
      },
      "marimba 1": {
        level: -7,
        play: () =>
          on(from(1, BREAK), (o, list) =>
            arp("marimba", o, list, {
              low: 60,
              order: [0, 2, 1, 3, 2, 4],
              pan: -0.7,
            }),
          ),
      },
      "marimba 2": {
        level: -8,
        // Five against six, so they meet only now and then
        play: () =>
          on(from(2, BREAK), (o, list) =>
            arp("marimba", o, list, {
              low: 64,
              order: [3, 1, 2, 0, -1],
              pan: 0.7,
            }),
          ),
      },
      violins: {
        ...{ level: 0, hall: 0.6 },
        // The highest notes are a tune, if somebody holds them.
        play: () =>
          bars([2, 3, 4, 5, 6, 7, 10, 11, 12, 13, 14, 15], (o, notes) => {
            const [middle, high, top] = notes.slice(2).map((m) => raised(m, 67))
            play.strings(o, top, 6, 1, -0.35)
            play.strings(o + 6, high, 4, 0.8, -0.35)
            play.strings(o + 10, top, 2, 0.8, -0.35)
            play.strings(o + 12, middle, 4, 0.8, -0.35)
          }),
      },
      flute: {
        ...{ level: -5, hall: 0.6 },
        play: () =>
          bars([4, 5, 6, 8, 9, 12, 13, 14, 15], (o, notes) => {
            const [middle, high, top] = notes.slice(2).map((m) => raised(m, 74))
            ;[
              [2, middle, 2],
              [4, high, 2],
              [6, top, 5],
              [11, high, 1],
              [12, top, 3],
            ].forEach(([s, m, l]) => play.flute(o + s, m, l, 1, 0.35))
          }),
      },
      cello: {
        ...{ level: -4, hall: 0.4 },
        play: () =>
          on([3, 4, 5, 6, 7, 9, 10, 11, 13, 14, 15], (o, list) =>
            inner("cello", o, list, { from: 55 }),
          ),
      },
      "string bed": {
        ...{ level: -9, hall: 0.6 },
        play: () =>
          on(from(3), (o, list) =>
            pad("strings", o, list, { low: 55, count: 4, g: 0.8 }),
          ),
      },
      choir: {
        ...{ level: -9, hall: 0.9 },
        play: () =>
          on([6, 7, 8, 11, 12, 13, 14, 15], (o, list) =>
            pad("choir", o, list, { low: 60, count: 3 }),
          ),
      },
      horns: {
        ...{ level: -8, hall: 0.6 },
        play: () =>
          on([7, 10, 11, 14, 15], (o, list) =>
            low(
              "horn",
              o,
              list,
              [
                [0, 5, 6, 0.8],
                [6, 8, 6],
                [12, 3, 4, 0.8],
              ],
              { low: 45 },
            ),
          ),
      },
      harp: {
        ...{ level: -11, hall: 0.5 },
        play: () =>
          on([2, 5, 6, 8, 9, 11, 13, 15], (o, list) =>
            arp("harp", o, list, {
              low: 48,
              order: [0, 1, 2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3, 2, 1],
              long: 3,
              pan: 0.5,
            }),
          ),
      },
      glockenspiel: {
        ...{ level: -13, hall: 0.7 },
        play: () =>
          on([4, 7, 8, 10, 13, 14, 15], (o, list) =>
            arp("glockenspiel", o, list, {
              low: 84,
              order: [2, -1, 0, 1, -1, 3, -1],
              every: 2,
            }),
          ),
      },
      rhodes: {
        level: -11,
        play: () =>
          on(BEATS, (o, list) =>
            chop("rhodes", o, list, "x..o..x...o..x..", {
              low: 57,
              count: 4,
              long: 2.4,
            }),
          ),
      },
      trumpets: {
        level: -8,
        play: () =>
          on([11, 14, 15], (o, list) =>
            chop("trumpet", o, list, "...x..x.......xx", {
              low: 67,
              long: 0.9,
            }),
          ),
      },
      bass: {
        ...{ level: -2, cut: 30, hall: 0 },
        play: () => {
          on([2, 3, 4, 8], (o, list) => low("sub", o, list, [[0, 1, 14, 0.8]]))
          on(BEATS, (o, list) => {
            low("bass", o, list, [
              [0, 1, 3],
              [3, 8, 1, 0.7],
              [6, 5, 1, 0.8],
              [8, 1, 1, 0.8],
              [10, 1, 2],
              [13, 8, 1, 0.7],
              [15, 5, 1, 0.7],
            ])
            low("sub", o, list, [
              [0, 1, 6, 0.4],
              [10, 1, 5, 0.4],
            ])
          })
        },
      },
      kick: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          on([3, 4], (o) => beat("kick", o, P, "x...x...x...x...", 0.7))
          on(BEATS, (o) =>
            beat("kick", o, P, "x.x.......xx....  x.x.......x..o.."),
          )
        },
      },
      snare: {
        level: -6,
        play: () => {
          on(BEATS, (o) =>
            beat("snare", o, P, "....x..-.-..x..-  ....x..-.-..x-ox"),
          )
          roll("snare", 9 * P, 16, 0.8)
          roll("snare", 5 * P, 8, 0.7)
        },
      },
      "claps out of step": {
        level: -13,
        // Reich's clapping, twelve steps against sixteen
        play: () => on(from(4), (o) => beat("clap", o, P, "xxx.xx.x.xx.", 0.7)),
      },
      "hats, shaker and blocks": {
        level: -14,
        play: () => {
          on(from(1), (o) => beat("shaker", o, P, "x-o-"))
          on(BEATS, (o) => beat("hat", o, P, "x-ooxoo-x-ooxoxo"))
          on(from(3), (o) => beat("woodblock", o, P, "x..x...x..x."))
        },
      },
      cymbals: {
        ...{ level: -12, hall: 0.4 },
        play: () =>
          on([5, 7, 9, 11, 13, 15], (o) => {
            play.swell(o, 16)
            play.crash(o)
          }),
      },
    }
  },
}
