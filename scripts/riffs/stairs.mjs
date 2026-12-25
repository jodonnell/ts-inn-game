/*
 * The Allegretto of Beethoven's Seventh: one rhythm that climbs from the cellos to the
 * violins, with somebody more on it at each landing.
 */
import { BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const CLIMB = chords("Am:16 E7/G#:16 E7:16 Am:16 C:16 G/B:16 B7:16 E7:16", P)
const LANDING = chords(
  "Fmaj7:16 C/E:16 Dm7:16 Am/C:16 Fmaj7:16 Dm7:16 B7b5/F:16 E7:16",
  P,
)
/** Long, short short, long, long */
const steps = (names) =>
  tune(
    names
      .split(" ")
      .map((name) => `${name}:4 ${name}:2 ${name}:2 ${name}:4 ${name}:4`)
      .join(" "),
    P,
  )
const TREAD = steps("E4 E4 D4 C4 E4 D4 D#4 E4")
const PAUSE = steps("E4 G4 F4 E4 A4 F4 D#4 E4")
// Ours, where he has another tune come in on top
const RAIL = tune(
  `E5:8 F5:4 E5:4 | E5:8 D5:4 B4:4 | D5:8 E5:4 D5:4 | C5:12 B4:4
   G5:8 E5:4 C5:4 | D5:8 E5:4 D5:4 | D#5:8 F#5:4 A5:4 | G#5:8 E5:4 D5:4`,
  P,
)
const VIEW = tune(
  `C5:8 A4:4 C5:4 | G5:12 E5:4 | F5:8 D5:4 C5:4 | E5:12 C5:4
   A5:8 G5:4 E5:4 | F5:8 A5:8 | A5:8 F5:4 D#5:4 | E5:8 G#5:8`,
  P,
)
const A = { list: CLIMB, tune: RAIL, tread: TREAD }
const B = { list: LANDING, tune: VIEW, tread: PAUSE }
const FORM = [A, A, A, B, A, B, A]

export default {
  title: "Up the Back Stairs",
  after: "Beethoven: Symphony No. 7, second movement",
  about:
    "One rhythm, up all the stairs with a tray, and at every landing another section joins in.",
  ...{ bpm: 84, steps: FORM.length * P, phrase: P, swing: 0.08, hall: 3 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 4, 5], {
        ...{ level: 2.5, pattern: BREAKS.heavy, calm: [1, 4], fades: [6] },
      }),
      "cellos, treading": dust.sings("celliShort", [0, 1, 2, 3, 4, 5, 6], {
        ...{ of: "tread", up: -12, long: 1.3, level: -3, cut: 60, hall: 0.5 },
      }),
      "violas, treading": dust.sings("violasShort", [1, 2, 4, 5], {
        ...{ of: "tread", long: 1.2, level: -5, pan: 0.3, hall: 0.5 },
      }),
      "violins, treading": dust.sings("violinsShort", [2, 4, 5], {
        ...{ of: "tread", up: 12, long: 1.2, level: -7, pan: -0.4, hall: 0.6 },
      }),
      "all the cellos": dust.sings("celli", [1, 4], {
        ...{ up: -12, level: -2, hall: 0.6 },
      }),
      "one violin": dust.sings("solo", [2, 3], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [4, 5], {
        ...{ level: -2, up: [0, 12] },
      }),
      "violins adrift": dust.rolls("violinsShort", [3, 5, 6], {
        ...{ from: 72, order: [2, 0, 1, -1, 0], pan: 0.6 },
        ...{ level: -11, hall: 0.8 },
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5, 6], { from: 57 }),
      basses: dust.roots("basses", [1, 2, 3, 4, 5, 6]),
      bass: dust.bass([1, 2, 4, 5]),
      "piano off the record": dust.chops("piano", [2, 3, 4, 5, 6], {
        ...{
          from: 52,
          rhythm: "x...o.o.x...o...",
          long: 3,
          level: -6,
          rough: 1.2,
        },
      }),
      organ: dust.held("organ", [4, 5], { from: 60, level: -11, rough: 0.8 }),
      "somebody at the top": dust.held("choir", [3, 6], {
        ...{ from: 59, level: -10, hall: 1 },
      }),
      "heavy feet": {
        ...{ level: -10, cut: 28, hall: 0.8 },
        play: () => {
          kit.roll("timpani", 2 * P, 32, 0.6)
          kit.roll("timpani", 4 * P, 32, 0.8)
          dust.on([0, 6], (o) => kit.play.bigDrum(o, 0.8))
        },
      },
      "a hand on the record": dust.scratches([1, 5]),
    }
  },
}
