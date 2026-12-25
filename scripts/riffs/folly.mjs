/*
 * La Folia, "the madness": chords so good that everybody from Corelli and Vivaldi to
 * Handel took them. In four beats here instead of three.
 */
import { BASSES, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const OPEN = chords("Dm:16 A7/C#:16 Dm:16 C:16 F:16 C/E:16 Dm:16 A7:16", P)
const CLOSED = chords(
  "Dm:16 A7/C#:16 Dm:16 C:16 F/A:16 C/G:16 Dm/F:8 A7:8 Dm:16",
  P,
)
const ASKS = tune(
  `D5:4 D5:8 E5:4 | C#5:16 | D5:4 D5:8 E5:4 | E5:16
   F5:4 F5:8 G5:4 | E5:16 | D5:4 D5:8 E5:4 | C#5:16`,
  P,
)
const TELLS = tune(
  `D5:4 D5:8 E5:4 | C#5:16 | D5:4 D5:8 E5:4 | E5:16
   F5:4 F5:8 G5:4 | E5:16 | F5:4 D5:4 E5:4 C#5:4 | D5:16`,
  P,
)
// Ours, a variation such as all of them wrote
const RAVES = tune(
  `A5:6 F5:2 D5:4 F5:4 | E5:6 C#5:2 A4:4 G5:4 | F5:6 D5:2 A4:4 D5:4 | E5:6 G5:2 C5:4 E5:4
   A5:6 F5:2 C5:4 F5:4 | G5:6 E5:2 C5:4 G5:4 | F5:6 E5:2 D5:4 A5:4 | G5:4 E5:4 C#5:8`,
  P,
)
const RESTS = tune(
  `A5:6 F5:2 D5:4 F5:4 | E5:6 C#5:2 A4:4 G5:4 | F5:6 D5:2 A4:4 D5:4 | E5:6 G5:2 C5:4 E5:4
   A5:6 F5:2 C5:4 F5:4 | G5:6 E5:2 C5:4 G5:4 | F5:4 D5:4 E5:4 C#5:4 | D5:16`,
  P,
)
const A = { list: OPEN, tune: ASKS, raves: RAVES }
const B = { list: CLOSED, tune: TELLS, raves: RESTS }
const FORM = [A, A, B, A, B, A, B]

export default {
  title: "Cabin Fever",
  after: "Vivaldi, Corelli, Handel and the rest: La Folia",
  about:
    "Three hundred years of madness on eight chords, each round with more people at it.",
  ...{ bpm: 86, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 2.8 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4, 5], {
        ...{ level: 2.5, thin: [3], fades: [6], calm: [1, 4] },
      }),
      "long lute, off the record": dust.rolls("saz", [0, 1, 2, 3, 4, 5, 6], {
        ...{ from: 50, order: [0, 2, 3, 2, 1, 2, 3, 2], pan: -0.2 },
        ...{ level: -4, rough: 1, hall: 0.35 },
      }),
      "cellos, stamping": dust.rolls("celliShort", [2, 4, 5], {
        ...{ from: 41, order: [0], every: 2, long: 0.8 },
        ...{ level: -6, cut: 60, hall: 0.4 },
      }),
      "violas, stamping": dust.rolls("violasShort", [4, 5], {
        ...{ from: 57, order: [1, 0, 2, 0], every: 2, long: 0.8, pan: 0.3 },
        ...{ level: -7, hall: 0.4 },
      }),
      "one violin": dust.sings("solo", [1, 3], { level: -1, pan: -0.15 }),
      "one violin, raving": dust.sings("solo", [4], {
        ...{ of: "raves", level: -2, pan: 0.15 },
      }),
      "all the violins": dust.sings("violins", [2, 4, 5], { level: -3 }),
      "all the violins, raving": dust.sings("violins", [5], {
        ...{ of: "raves", level: -2, up: 12 },
      }),
      "violins adrift": dust.rolls("violinsShort", [4, 5, 6], {
        ...{ from: 74, order: [2, 0, 1, -1, 0], pan: 0.6 },
        ...{ level: -10, hall: 0.8 },
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5, 6], { from: 55 }),
      "cellos' own tune": dust.moves("celli", [1, 3, 4, 5, 6]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6]),
      bass: dust.bass([1, 2, 4, 5], { plays: BASSES.pushing }),
      harpsichord: dust.chops("harpsichord", [2, 4, 5], {
        ...{
          from: 60,
          count: 4,
          rhythm: "x...x..oo...x...",
          level: -11,
          rough: 1,
        },
      }),
      "a choir with a fever": dust.held("choir", [3, 5], {
        ...{ from: 62, level: -10, hall: 1 },
      }),
      "second drummer": dust.taps([2, 5], {
        ...{ dum: "x.....x.x.......", tek: "...o..-...x..o.-" },
      }),
      "a hand on the record": dust.scratches([1, 4, 5]),
      "one last knock": {
        ...{ level: -10, cut: 28, hall: 1 },
        play: () => {
          kit.roll("timpani", 4 * P, 32, 0.7)
          kit.beat("bigDrum", 6 * P, P / 2, `x${".".repeat(31)}`)
        },
      },
    }
  },
}
