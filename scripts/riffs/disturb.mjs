/*
 * The slow movement of Beethoven's Pathétique, at the speed of somebody who carries their
 * shoes along the hallway.
 */
import { BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const DOOR = chords(
  "Ab:8 Eb/G:8 Ab7/Gb:16 Fm7:16 Eb7:16 Db:16 Bbm7:16 Eb7:16 Ab:16",
  P,
)
const HALL = chords(
  "Fm:16 C7/E:16 Fm/Eb:16 Bb7/D:16 Db:16 Ab/C:16 G7/B:16 C7:16",
  P,
)
const QUIET = tune(
  `C5:8 Bb4:8 | Eb5:12 Db5:4 | C5:4 Eb5:4 Ab5:4 Bb5:4 | Eb5:16
   F5:12 Eb5:4 | Db5:8 C5:4 Bb4:4 | Bb4:8 Db5:4 G4:4 | Ab4:16`,
  P,
)
// Ours
const FLOORBOARD = tune(
  `Ab5:12 F5:4 | G5:8 E5:8 | Ab5:12 F5:4 | D5:8 F5:8
   Db5:8 F5:8 | Eb5:8 C5:8 | D5:8 F5:8 | E5:8 C5:8`,
  P,
)
const A = { list: DOOR, tune: QUIET }
const B = { list: HALL, tune: FLOORBOARD }
const FORM = [A, A, B, A, B, A]

export default {
  title: "Do Not Disturb",
  after: "Beethoven: Sonata Pathétique, second movement",
  about:
    "Beethoven at his gentlest, on a piano behind two doors, with a clarinet out in the hallway. For the night.",
  ...{ bpm: 80, steps: FORM.length * P, phrase: P, swing: 0.14, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{ level: 0, leads: 0.4, calm: [1, 4], thin: [3], fades: [5] },
        pattern: BREAKS.stumbling,
      }),
      "piano, behind two doors": dust.rolls("piano", [0, 1, 2, 3, 4, 5], {
        ...{ from: 51, order: [2, 0, 1, 0], long: 1.8 },
        ...{ level: -5, rough: 1.2, hall: 0.4 },
      }),
      "piano tune": dust.sings("piano", [0, 1], { level: -1, hall: 0.6 }),
      clarinet: dust.sings("clarinet", [2], {
        level: -2,
        pan: 0.25,
        hall: 0.9,
      }),
      "one violin": dust.sings("solo", [3], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [4], { level: -2 }),
      "cellos with them": dust.sings("celli", [4], { level: -4, up: -12 }),
      "the far end": dust.sings("vibraphone", [5], {
        ...{ level: -4, long: 1.4, pan: 0.4, hall: 1 },
      }),
      "violins, held": dust.held("violins", [3, 4, 5], {
        from: 67,
        level: -11,
      }),
      "violas, held": dust.held("violas", [1, 2, 3, 4, 5], { from: 56 }),
      cellos: dust.moves("celli", [2, 3, 5]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5]),
      bass: dust.bass([1, 2, 4], { level: -3 }),
      organ: dust.held("organ", [4], { from: 60, level: -13, rough: 0.8 }),
      ghosts: dust.held("choir", [3, 5], { from: 60, level: -11, hall: 1 }),
      "music box in a drawer": dust.rolls("musicBox", [0, 2, 5], {
        ...{ from: 77, order: [0, -1, 2, -1, 1, -1, -1], pan: -0.5 },
        ...{ level: -14, rough: 1.5, hall: 0.8 },
      }),
      "a hand on the record": dust.scratches([1, 4], { level: -14 }),
    }
  },
}
