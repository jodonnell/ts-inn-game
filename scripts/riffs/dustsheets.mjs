/*
 * Chopin's shortest Prelude, thirteen bars of nothing but chords, at half its speed: its
 * first four bars are one round here, and the next are another.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, stretched, tune } from "../orchestra.mjs"

const PROUD = chords(
  `Cm:8 Fm7/Ab:8 G7:8 Cm:8 | Ab:8 Db:8 Eb7:8 Ab:8
   G7/B:8 C7:8 Fm:8 Cm/Eb:8 | D7:8 G/B:8 D7/A:8 G:8`,
  P,
)
const SINKING = chords(
  `Cm:8 G/B:8 Gm/Bb:8 Am7b5:8 | Ab:8 G7:8 Cm/Eb:8 G7/D:8
   Ab:16 Db:16 | G7:16 Cm:16`,
  P,
)
const LOUD = tune(
  `G5:4 Ab5:4 G5:3 F5:1 Eb5:4 | Eb5:4 F5:4 Eb5:3 Db5:1 C5:4
   D5:4 E5:4 F5:3 F5:1 Eb5:4 | D5:4 D5:4 C5:3 C5:1 B4:4`,
  P / 2,
)
const SOFT = tune(
  `G5:4 G5:4 G5:3 F5:1 Eb5:4 | Eb5:4 F5:4 Eb5:3 C5:1 D5:4
   C5:4 Eb5:4 F5:4 Db5:4 | B4:4 D5:4 C5:8`,
  P / 2,
)
// Ours, to go with either
const OVER = tune(
  `r:8 C5:8 | B4:8 G4:8 | r:8 F5:8 | G5:8 Eb5:8
   r:8 G5:8 | Ab5:8 G5:8 | F#5:8 G5:8 | A5:8 B5:8`,
  P,
)
const A = { list: PROUD, tune: stretched(LOUD, 2), over: OVER }
const B = { list: SINKING, tune: stretched(SOFT, 2) }
const FORM = [A, A, B, A, B, A, B]

export default {
  title: "Dust Sheets",
  after: "Chopin: Prelude in C minor, Op. 28 No. 20",
  about:
    "Enormous chords in a shut-up ballroom, with drums so heavy that the chandelier minds.",
  ...{ bpm: 84, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 3.4 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    const { play } = kit
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ level: 3, pattern: BREAKS.heavy, calm: [2], fades: [6] },
      }),
      "piano, both hands": dust.chops("piano", [0, 1, 2, 3, 4, 5, 6], {
        ...{ from: 55, count: 4, rhythm: "x.......", long: 7 },
        ...{ level: -2, rough: 1, hall: 0.6 },
      }),
      "piano tune": dust.sings("piano", [0, 1, 4], { level: -3, hall: 0.6 }),
      "violas, stamping": dust.rolls("violasShort", [1, 3, 5], {
        ...{ from: 55, order: [0, 2, 1, 2], every: 2, long: 0.8, pan: 0.3 },
        level: -7,
      }),
      "violins adrift": dust.rolls("violinsShort", [3, 5, 6], {
        ...{ from: 72, order: [0, 2, 1, -1, 2, -1, -1], pan: -0.6 },
        ...{ level: -10, hall: 0.8 },
      }),
      "one violin": dust.sings("solo", [2], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [3, 4, 5], {
        ...{ level: -2, up: [0, 12] },
      }),
      "violas on top of it": dust.sings("violas", [3, 5], {
        ...{ of: "over", level: -5, pan: 0.3 },
      }),
      "violas, held": dust.held("violas", [2, 4, 6], { from: 56 }),
      "cellos, held": dust.moves("celli", [2, 3, 4, 5, 6]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6], { every: 8 }),
      bass: dust.bass([1, 2, 3, 5], { plays: BASSES.halves }),
      organ: dust.held("organ", [3, 5], { from: 60, level: -11, rough: 0.8 }),
      "guests of long ago": dust.held("choir", [0, 4, 5, 6], {
        ...{ from: 60, level: -10, hall: 1 },
      }),
      "something falls upstairs": {
        ...{ level: -10, cut: 28, hall: 1 },
        play: () => {
          for (const i of [0, 4, 6]) play.bigDrum(i * P, 0.9)
          kit.roll("timpani", 3 * P, 32, 0.7)
          kit.roll("timpani", 5 * P, 32, 0.8)
        },
      },
      "a hand on the record": dust.scratches([1, 3]),
    }
  },
}
