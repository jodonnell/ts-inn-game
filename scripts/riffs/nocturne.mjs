/*
 * Chopin's best known Nocturne, in twelve eighths, leaned on until it goes in sixteen. The
 * second half of each round has the same tune over sadder chords.
 */
import { BASSES, createDust, P } from "../dust.mjs"
import { chords, later, tune } from "../orchestra.mjs"

const NIGHT = chords(
  `Eb:8 Bb/D:4 Eb:4 | C7/E:8 Fm:8 | Bb7:8 Cm:8 | Bb7:8 Eb:8
   Cm:8 Bb/D:4 Cm/Eb:4 | C7/E:8 Fm:8 | G7:8 Cm:8 | Fm7:8 Ab:8`,
  P,
)
const FAR = chords(
  "Abmaj7:16 Eb/G:16 Fm7:16 Cm:16 Abmaj7:16 Fm7:16 G7sus:16 G7:16",
  P,
)
const PHRASE = tune(
  `G5:6 F5:1 G5:1 F5:4 Eb5:3 Bb4:1 | G5:3 C5:1 C6:3 G5:1 Bb5:4 Ab5:3 G5:1
   F5:4 G5:3 D5:1 Eb5:4 C5:4 | Bb4:1 D6:1 C6:1 Bb5:1 Ab5:1 G5:1 Ab5:1 C5:1 D5:1 Eb5:7`,
  P / 2,
)
// Ours
const REPLY = tune(
  `C5:4 Eb5:4 G5:8 | Bb5:12 G5:4 | Ab5:8 F5:4 Eb5:4 | G5:8 Eb5:8
   C5:4 Eb5:4 G5:8 | Ab5:8 C6:8 | C6:8 G5:8 | B5:8 D5:8`,
  P,
)
const A = { list: NIGHT, tune: [...PHRASE, ...later(PHRASE, P / 2)] }
const B = { list: FAR, tune: REPLY }
const FORM = [A, A, B, A, B, A]

export default {
  title: "No Vacancy",
  after: "Chopin: Nocturne in E flat, Op. 9 No. 2",
  about:
    "The Nocturne everybody's aunt could play, over a lazy break, with a violin that has had two glasses.",
  ...{ bpm: 80, steps: FORM.length * P, phrase: P, swing: 0.16, hall: 3 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4], { fades: [5], thin: [3], calm: [1] }),
      "left hand, off the record": dust.rolls("piano", [0, 1, 2, 3, 4, 5], {
        ...{ from: 51, order: [0, -1, 2, 1, 3, -1, 2, 1], long: 2 },
        ...{ level: -4, rough: 1.2, hall: 0.35 },
      }),
      "piano tune": dust.sings("piano", [0, 1], { level: -2, hall: 0.6 }),
      "one violin": dust.sings("solo", [2, 3], { level: 0, pan: -0.15 }),
      "all the violins": dust.sings("violins", [4], { level: -2 }),
      "the bar, still open": dust.sings("vibraphone", [5], {
        ...{ level: -4, long: 1.4, hall: 1 },
      }),
      "violins, held": dust.held("violins", [2, 3, 4, 5], {
        ...{ level: -10, from: 63 },
      }),
      "violas, held": dust.held("violas", [1, 2, 3, 4], { from: 55 }),
      "cellos' own tune": dust.moves("celli", [2, 3, 4, 5]),
      basses: dust.roots("basses", [0, 3, 4, 5], { every: 8 }),
      bass: dust.bass([1, 2, 4], { plays: BASSES.halves }),
      rhodes: dust.rolls("rhodes", [2, 4], {
        ...{ from: 65, order: [0, -1, 2, -1, 1, 3, -1, -1], long: 3 },
        level: -11,
      }),
      glasses: dust.rolls("celesta", [0, 2, 3, 4, 5], {
        ...{ from: 79, order: [2, -1, -1, 0, -1, -1, -1, 1, -1, -1, -1] },
        ...{ level: -15, pan: 0.5, hall: 1 },
      }),
      "second drummer": dust.taps([2, 4], { tambourine: "..x...x...x...xo" }),
      "a hand on the record": dust.scratches([1, 4]),
    }
  },
}
