/*
 * Bach's Air at half its speed, so that the first note alone lasts two bars and the bass
 * has all the time in the world to walk away under it.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const AIR = chords(
  `D:8 D/C#:8 | Bm:8 D/A:8 | G:8 Em:8 | E7/G#:4 A:12
   D/F#:16 | B7/D#:16 | Em:8 A7:8 | D:8 A7/C#:8`,
  P,
)
const CLOUD = chords(
  "Bm:16 F#m/A:16 G:16 D/F#:16 Em:16 Bm/D:16 C#m7b5:16 F#7:16",
  P,
)
const LONG = tune(
  `F#5:32 | F#5:4 B5:4 G5:4 E5:4 | D5:4 C#5:12
   A5:12 F#5:4 | D#5:8 A5:8 | G5:8 E5:4 C#5:4 | D5:8 C#5:8`,
  P,
)
// Ours
const SHADE = tune(
  `D5:12 F#5:4 | C#5:16 | B4:8 D5:8 | A4:8 F#5:8
   G5:12 E5:4 | F#5:8 D5:8 | E5:8 C#5:8 | C#5:8 A#4:8`,
  P,
)
const A = { list: AIR, tune: LONG }
const B = { list: CLOUD, tune: SHADE }
const FORM = [A, A, B, A, B, A]

export default {
  title: "Late Checkout",
  after: "Bach: Air, from the Suite No. 3 in D",
  about:
    "The one with the very long note, in a dressing gown at noon. The kindest of them all.",
  ...{ bpm: 80, steps: FORM.length * P, phrase: P, swing: 0.16, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{
          level: 1.5,
          pattern: BREAKS.lazy,
          thin: [3],
          fades: [5],
          calm: [1],
        },
      }),
      "cellos, walking": {
        ...{ level: -4, cut: 60, hall: 0.4 },
        // Down and up an octave, as his do
        play: () =>
          dust.on([0, 1, 2, 3, 4, 5], (o, { list }) =>
            kit.low(
              ...["celli", o, list],
              [
                [0, 8, 4],
                [4, 1, 4, 0.8],
                [8, 8, 4],
                [12, 1, 4, 0.8],
              ],
              { low: 38 },
            ),
          ),
      },
      "one violin": dust.sings("solo", [1, 2], { level: 0, pan: -0.1 }),
      "all the violins": dust.sings("violins", [0, 3], {
        level: -2,
        hall: 0.9,
      }),
      "all the violins, and higher": dust.sings("violins", [4], {
        ...{ level: -1, up: [0, 12] },
      }),
      "one flute": dust.sings("flute", [5], { level: -4, pan: 0.2, hall: 1 }),
      "violas' own tune": dust.moves("violas", [1, 2, 3, 4, 5], { from: 62 }),
      "violas, held": dust.held("violas", [3, 4, 5], { from: 55, level: -9 }),
      basses: dust.roots("basses", [0, 3, 4, 5], { every: 8 }),
      bass: dust.bass([1, 2, 4], { plays: BASSES.halves }),
      "piano off the record": dust.chops("piano", [1, 2, 3, 4, 5], {
        ...{ from: 54, count: 4, rhythm: "x.....o.x.......", long: 5 },
        ...{ level: -6, rough: 1.1, hall: 0.4 },
      }),
      rhodes: dust.rolls("rhodes", [2, 4], {
        ...{
          from: 66,
          order: [0, -1, 2, 1, -1, 3, -1, 2],
          long: 2,
          level: -10,
        },
      }),
      organ: dust.held("organ", [3, 4], { from: 57, level: -12, rough: 0.6 }),
      "spoons in saucers": dust.rolls("celesta", [0, 2, 4, 5], {
        ...{ from: 81, order: [1, -1, -1, 2, -1, -1, 0, -1, 3, -1, -1] },
        ...{ level: -15, pan: 0.5, hall: 1 },
      }),
      "second drummer": dust.taps([2, 4], { shaker: "x.o.x.o-x.o.x.oo" }),
      "a hand on the record": dust.scratches([1, 4]),
    }
  },
}
