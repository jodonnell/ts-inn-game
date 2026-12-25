/*
 * Schubert's Serenade, sung up at a window with a guitar. The window is the wrong one, and
 * nobody has the heart to say so.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const BELOW = chords("Dm:16 Gm/Bb:16 A7/C#:16 Dm:16 F:16 C7/E:16 F:16 A7:16", P)
const ABOVE = chords(
  "Bbmaj7:16 F/A:16 Gm7:16 Dm/F:16 Bbmaj7:16 Gm:16 Em7b5:16 A7:16",
  P,
)
const PLEA = tune(
  `A4:2 Bb4:2 A4:2 D5:8 A4:2 | G4:2 A4:2 G4:2 D5:8 G4:2 | G4:6 F4:2 E4:8 | F4:4 D4:12
   A4:2 Bb4:2 A4:2 F5:8 C5:2 | Bb4:2 C5:2 Bb4:2 E5:8 Bb4:2 | C5:6 Bb4:2 A4:8 | G4:4 A4:4 C#5:8`,
  P,
)
// Ours: who lives there after all
const REPLY = tune(
  `D5:2 E5:2 D5:2 F5:10 | C5:2 D5:2 C5:2 A4:10 | Bb4:2 C5:2 Bb4:2 D5:8 F5:2 | A4:16
   D5:2 E5:2 F5:2 A5:10 | G5:6 F5:2 D5:8 | E5:6 D5:2 Bb4:8 | A4:8 C#5:8`,
  P,
)
const A = { list: BELOW, tune: PLEA }
const B = { list: ABOVE, tune: REPLY }
const FORM = [A, A, B, A, B, A]

export default {
  title: "Under the Wrong Window",
  after: "Schubert: Ständchen",
  about:
    "A cello sings up at a window, a violin leans out, and the plucked strings pretend to be a guitar.",
  ...{ bpm: 78, steps: FORM.length * P, phrase: P, swing: 0.16, hall: 3 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{ pattern: BREAKS.lazy, thin: [3], fades: [5], calm: [1] },
      }),
      "guitar, off the record": dust.rolls("pizz", [0, 1, 2, 3, 4, 5], {
        ...{ from: 53, order: [0, -1, 1, 2, -1, 1, 2, -1], pan: -0.25 },
        ...{ level: -3, rough: 1.2, hall: 0.35 },
      }),
      "a second guitar": dust.rolls("pizz", [2, 3, 4], {
        ...{ from: 65, order: [1, -1, 2, -1, -1, 0, -1], pan: 0.6 },
        ...{ level: -9, hall: 0.8 },
      }),
      "one cello": dust.sings("cello", [1, 3], { level: 0, up: 0, pan: 0.15 }),
      "one violin": dust.sings("solo", [2, 3], {
        level: -2,
        up: 12,
        pan: -0.2,
      }),
      "all the violins": dust.sings("violins", [4], {
        ...{ level: -1, up: [0, 12] },
      }),
      "a whistle on the way home": dust.sings("flute", [5], {
        ...{ level: -6, up: 12, pan: 0.4, hall: 1 },
      }),
      "violins, held": dust.held("violins", [3, 4, 5], {
        from: 65,
        level: -10,
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5], { from: 57 }),
      "cellos' own tune": dust.moves("celli", [2, 4, 5]),
      basses: dust.roots("basses", [0, 3, 4, 5]),
      bass: dust.bass([1, 2, 4], { plays: BASSES.lazy }),
      "soft piano": dust.chops("piano", [1, 2, 3, 4], {
        ...{ from: 55, count: 4, rhythm: "x.....o...x.....", long: 5 },
        ...{ level: -7, rough: 0.9, hall: 0.5 },
      }),
      rhodes: dust.rolls("rhodes", [2, 4], {
        ...{
          from: 64,
          order: [0, -1, 2, 1, -1, 3, -1, 2],
          long: 2,
          level: -11,
        },
      }),
      "the neighbours": dust.held("choir", [4], {
        ...{ from: 60, level: -12, hall: 1 },
      }),
      "second drummer": dust.taps([2, 4], { shaker: "x.o.x.o-x.o.x.oo" }),
      "a hand on the record": dust.scratches([1, 4]),
    }
  },
}
