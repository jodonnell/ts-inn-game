/*
 * Allegri's Miserere, which nobody was allowed to write down: one voice that goes up where no
 * voice should, on a tape that somebody made all the same. It is heard outside: see
 * streetMusic.ts.
 */
import { closeIn, hurry, layAir, scraps } from "../sparse.mjs"

const ALL = 256
/** [when, note, for how long]: she never quite finishes. */
const SHE = [
  [0, 67, 12],
  [30, 70, 5],
  [35, 72, 13],
  [74, 72, 4],
  [78, 79, 4],
  [82, 84, 16],
  [122, 82, 3],
  [125, 80, 3],
  [128, 79, 12],
  [164, 67, 5],
  [169, 68, 14],
  [204, 74, 3],
  [207, 75, 15],
]
const WAVES = [
  [138, 162],
  [224, 254],
]

export default {
  title: "Not to Be Written Down",
  after: "Allegri: Miserere",
  about:
    "One voice on a warped tape, that climbs, stops, and leaves the tape running. Others know the words too.",
  ...{ bpm: 60, steps: ALL, phrase: 64, hall: 6.5 },
  stems: {
    dread: ["one voice", "a tape"],
    pulse: ["those below", "a heart", "an organ that breathes"],
    break: ["scraps of a break", "bass"],
    chase: ["all who know it", "a bell", "low bows"],
    lure: ["a child", "small bells"],
  },
  layers(kit) {
    const { play, line, loop, roll } = kit
    return {
      "one voice": {
        ...{ level: 0, cut: 150, hall: 1 },
        play: () => {
          for (const [s, m, l] of SHE) play.choir(s, m, l, 0.9, -0.1)
        },
      },
      "a tape": {
        ...{ level: -15, cut: 40, hall: 0.05 },
        play: () => layAir(kit, "tape", ALL),
      },
      "those below": {
        ...{ level: -2, cut: 50, hall: 0.9 },
        play: () => {
          for (const [s, notes, l] of [
            [16, [43, 50], 10],
            [54, [44, 51], 12],
            [104, [41, 48], 12],
            [148, [43, 49], 10],
            [188, [44, 50], 11],
            [228, [43, 44], 14],
          ])
            play.choir(s, notes, l, 0.9, 0.3)
        },
      },
      "a heart": {
        ...{ level: -5, cut: 26, hall: 0.3 },
        play: () => {
          // Only while nobody sings
          for (const from of [14, 52, 102, 144, 186, 226])
            for (let s = from; s < from + 14; s += 5) {
              play.bigDrum(s, 0.9)
              play.bigDrum(s + 1.2, 0.5)
            }
        },
      },
      "an organ that breathes": {
        ...{ level: -11, cut: 40, hall: 0.6 },
        play: () => {
          for (const [s, m] of [
            [40, 36],
            [90, 41],
            [170, 32],
            [210, 38],
          ])
            play.organ(s, [m, m + 12, m + 19], 13, 0.6)
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 35, rough: 2.6, hall: 0.1 },
        play: () =>
          scraps(
            kit,
            [
              [20, 10],
              [56, 16],
              [102, 18],
              [140, 22],
              [188, 14],
              [224, 30],
            ],
            ["x..x....x.x.....", "....x..-....x.-.", "x.o.x.o-x.o.xoo-"],
          ),
      },
      bass: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          for (const [s, m, l] of [
            ...[
              [20, 31, 8],
              [56, 32, 14],
              [102, 29, 16],
              [140, 31, 10],
            ],
            ...[
              [152, 32, 9],
              [188, 32, 12],
              [224, 31, 14],
              [240, 30, 13],
            ],
          ])
            play.bass(s, m, l)
        },
      },
      "all who know it": {
        ...{ level: 0, cut: 80, hall: 0.7 },
        play: () => {
          for (const wave of WAVES) {
            closeIn(play.choir, wave, [55, 60, 61, 67, 68, 72, 73], 3, 0.4)
            closeIn(play.violins, [wave[0] + 8, wave[1]], [79, 80, 84, 85], 4)
          }
        },
      },
      "a bell": {
        ...{ level: -3, cut: 50, hall: 0.6 },
        play: () => {
          for (const wave of WAVES)
            hurry(wave, 6, (s, g) => play.churchBell(s, 55, 4, g), {
              ...{ faster: 0.88, least: 1.5 },
            })
        },
      },
      "low bows": {
        ...{ level: -4, cut: 50, hall: 0.3 },
        play: () => {
          for (const wave of WAVES) {
            loop("celliShort", wave, [[0, 43, 0.6]], 2 / 3, { grow: [0.2, 1] })
            roll("timpani", wave[1], wave[1] - wave[0])
          }
        },
      },
      "a child": {
        ...{ level: 0, hall: 1 },
        // It has learned the high part by listening at the door.
        play: () => {
          for (const [o, g] of [
            [14, 0.7],
            [100, 0.9],
            [184, 0.8],
          ])
            line(
              "flute",
              o,
              [
                [0, 72, 2],
                [2, 79, 2],
                [4, 84, 6],
                [10, 82, 1],
                [11, 80, 1],
                [12, 79, 5],
              ],
              g,
              { pan: 0.4 },
            )
        },
      },
      "small bells": {
        ...{ level: -6, hall: 1 },
        play: () => {
          for (const o of [24, 58, 112, 196, 240])
            [91, 96, 95].forEach((m, i) =>
              play.glockenspiel(o + i * 3, m, 3, 0.8 - 0.2 * i, -0.4),
            )
        },
      },
    }
  },
}
