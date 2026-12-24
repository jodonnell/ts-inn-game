/*
 * The Largo from Dvorak's New World, for the small hours: hardly any drums, and an oboe
 * that has a long way to go.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, stretched, tune } from "../orchestra.mjs"

const HOME = chords(
  "Db:16 Bbm:16 Ab7:16 Ab7/C:16 Bbm7:16 Gbmaj7:16 Ebm7:8 Ab7:8 Db:16",
  P,
)
const ROAD = chords(
  "Gbmaj7:16 Db/F:16 Ebm7:16 Db:16 Gbmaj7:16 F7/A:16 Bbm:16 Ab7:16",
  P,
)
const GOING = stretched(
  tune(
    `F4:3 Ab4:1 Ab4:4 F4:3 Eb4:1 Db4:4 | Eb4:3 F4:1 Ab4:3 F4:1 Eb4:8
     F4:3 Ab4:1 Ab4:4 F4:3 Eb4:1 Db4:4 | Eb4:3 F4:1 Eb4:3 Db4:1 Db4:8`,
    P / 2,
  ),
  2,
)
// Ours
const LAMPS = tune(
  `Bb4:4 Db5:12 | C5:4 Ab4:12 | Bb4:4 Db5:12 | Ab4:16
   Bb4:4 Db5:8 F5:4 | Eb5:8 C5:8 | Db5:16 | Eb5:8 C5:8`,
  P,
)
const A = { list: HOME, tune: GOING }
const B = { list: ROAD, tune: LAMPS }
const FORM = [A, A, B, A, B, A]

export default {
  title: "The Long Way Home",
  after: "Dvorak: Symphony No. 9, From the New World, second movement",
  about:
    "Goes home by the longest road, with an oboe, a few lit windows and drums that whisper. For the night.",
  ...{ bpm: 78, steps: FORM.length * P, phrase: P, swing: 0.16, hall: 3.6 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{ level: -1, leads: 0.35, pattern: BREAKS.lazy, calm: [1, 2, 4] },
        ...{ thin: [3], fades: [] },
      }),
      "soft piano": dust.chops("piano", [0, 1, 2, 3, 4, 5], {
        ...{ from: 53, count: 4, rhythm: "x.....o...o.....", long: 6 },
        ...{ level: -4, rough: 1, hall: 0.5 },
      }),
      oboe: dust.sings("oboe", [1, 3], {
        level: -1,
        up: 12,
        pan: 0.1,
        hall: 0.9,
      }),
      "one violin": dust.sings("solo", [2], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [4], { level: -2, up: [0, 12] }),
      "a horn far off": dust.sings("horn", [5], {
        level: -4,
        pan: -0.3,
        hall: 1,
      }),
      "violins, held": dust.held("violins", [3, 4, 5], {
        from: 65,
        level: -10,
      }),
      "violas, held": dust.held("violas", [0, 2, 3, 4, 5], {
        from: 56,
        level: -7,
      }),
      "cellos' own tune": dust.moves("celli", [1, 2, 3, 4, 5]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5]),
      bass: dust.bass([1, 2, 4], { plays: BASSES.lazy, level: -0.5 }),
      "lit windows": dust.rolls("vibraphone", [1, 2, 3, 4], {
        ...{
          from: 65,
          order: [0, -1, -1, 2, -1, -1, 1, -1, -1, 3, -1, -1, -1],
        },
        ...{ long: 3, level: -9, pan: 0.45, hall: 1 },
      }),
      ghosts: dust.held("choir", [0, 3, 4, 5], {
        from: 58,
        level: -10,
        hall: 1,
      }),
      stars: dust.rolls("celesta", [0, 2, 3, 5], {
        ...{ from: 80, order: [1, -1, -1, -1, -1, 2, -1, -1, 0, -1, -1] },
        ...{ level: -15, pan: -0.5, hall: 1 },
      }),
      "a hand on the record": dust.scratches([1], { level: -15 }),
    }
  },
}
