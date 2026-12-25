/*
 * Mozart's fortieth Symphony, whose sighs come one after the other like guests at the desk.
 * Its upbeats are at the ends of the bars here, too.
 */
import { BASSES, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const QUEUE = chords(
  "Gm:16 Gm/F:16 Eb:16 Am7b5:16 D7/F#:16 D7/A:16 D7:16 Gm:16",
  P,
)
const PLEASE = chords(
  "Eb:16 Bb/D:16 Cm7:16 Gm/Bb:16 Am7b5:16 D7:16 Gm:16 D7:16",
  P,
)
const SIGHS = tune(
  `D5:4 Eb5:2 D5:2 D5:4 Eb5:2 D5:2 | D5:4 Bb5:8 Bb5:2 A5:2
   G5:4 G5:2 F5:2 Eb5:4 Eb5:2 D5:2 | C5:12 D5:2 C5:2
   C5:4 D5:2 C5:2 C5:4 D5:2 C5:2 | C5:4 A5:8 A5:2 G5:2
   F#5:4 F#5:2 Eb5:2 D5:4 D5:2 C5:2 | Bb4:12 Eb5:2 D5:2`,
  P,
)
// Ours
const PATIENCE = tune(
  `G5:12 F5:4 | F5:8 D5:8 | Eb5:12 D5:4 | D5:8 Bb4:8
   C5:12 Eb5:4 | D5:8 F#5:8 | G5:12 Bb5:4 | A5:8 F#5:8`,
  P,
)
const A = { list: QUEUE, tune: SIGHS }
const B = { list: PLEASE, tune: PATIENCE }
const FORM = [A, A, B, A, B, A, A]

export default {
  title: "Everybody Wants Something",
  after: "Mozart: Symphony No. 40",
  about:
    "Mozart's sighs at the speed of a long queue, over restless violas and a break that has seen worse.",
  ...{ bpm: 88, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 2.8 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ thin: [4], fades: [6], calm: [2] },
      }),
      "violas, off the record": dust.chops(
        "violasShort",
        [0, 1, 2, 3, 4, 5, 6],
        {
          ...{ from: 55, count: 2, rhythm: "xo-oxo-o", long: 0.8 },
          ...{ level: -4, rough: 1.1, hall: 0.35 },
        },
      ),
      "one violin": dust.sings("solo", [1, 2], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [3, 5], {
        ...{ level: -1, up: [0, 12] },
      }),
      "all the violins, patiently": dust.sings("violins", [4], { level: -3 }),
      "a bassoon behind them": dust.sings("bassoon", [3], {
        ...{ level: -7, up: -24, pan: 0.3 },
      }),
      "sighs down the hallway": dust.sings("vibraphone", [6], {
        ...{ level: -5, long: 1.4, hall: 1 },
      }),
      "violins, stamping": dust.rolls("violinsShort", [3, 5], {
        ...{ from: 67, order: [1, 0, 2, 0], every: 2, long: 0.8, pan: 0.45 },
        ...{ level: -9, hall: 0.4 },
      }),
      "violas, held": dust.held("violas", [2, 4, 5, 6], { from: 57 }),
      "cellos' own tune": dust.moves("celli", [2, 3, 4, 5, 6]),
      horns: dust.held("horn", [3, 5], { from: 53, level: -11, hall: 0.8 }),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6]),
      bass: dust.bass([1, 2, 3, 5], { plays: BASSES.pushing }),
      "piano off the record": dust.chops("piano", [1, 2, 3, 4, 5], {
        ...{
          from: 55,
          rhythm: "x.....o.....x...",
          long: 5,
          level: -7,
          rough: 1.2,
        },
      }),
      "the desk bell": dust.rolls("celesta", [0, 2, 4, 6], {
        ...{ from: 84, order: [0, -1, 0, ...Array(29).fill(-1)] },
        ...{ level: -15, pan: 0.5, hall: 0.9 },
      }),
      "second drummer": dust.taps([3, 5], {
        ...{ highSnare: "...-..o....-.o.-", tambourine: "..x...x...x...xo" },
      }),
      "a hand on the record": dust.scratches([1, 3, 5]),
    }
  },
}
