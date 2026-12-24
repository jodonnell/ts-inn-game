/*
 * Paganini's last Caprice at less than half its speed, so that a whole section can play
 * what nearly killed one violinist.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const THEME = chords(
  "Am:16 E7/G#:16 Am:16 E7:16 F:16 Am/E:16 B7b5/F:8 E7:8 Am:16",
  P,
)
const TURNS = chords("A7:16 Dm:16 G7:16 C:16 F:16 Dm:16 B7b5/F:16 E7:16", P)
const DEVIL = tune(
  `A4:6 A4:2 A4:2 C5:2 B4:2 A4:2 | E5:6 E4:2 E4:2 G#4:2 F#4:2 E4:2
   A4:6 A4:2 A4:2 C5:2 B4:2 A4:2 | E5:6 E4:2 E4:2 G#4:2 F#4:2 E4:2
   A4:6 C5:2 C5:2 F5:2 E5:2 C5:2 | E5:6 C5:2 C5:2 E5:2 D5:2 C5:2
   B4:6 D#5:2 B4:2 D5:2 C5:2 B4:2 | A4:16`,
  P,
)
const DEAL = tune(
  `A4:6 A4:2 A4:2 Bb4:2 A4:2 G4:2 | F4:6 D5:2 D5:2 F5:2 E5:2 D5:2
   G4:6 G4:2 G4:2 A4:2 G4:2 F4:2 | E4:6 C5:2 C5:2 E5:2 D5:2 C5:2
   F5:6 C5:2 C5:2 F5:2 E5:2 C5:2 | D5:6 A4:2 A4:2 D5:2 C5:2 A4:2
   B4:6 D#5:2 D#5:2 F5:2 D#5:2 B4:2 | E5:8 D5:4 B4:4`,
  P,
)
// Ours, long notes over all that hurry
const DEBT = tune(
  `E5:16 | D5:12 B4:4 | C5:16 | B4:12 G#4:4 | A4:8 C5:8 | E5:12 C5:4 | D#5:8 D5:8 | C5:16`,
  P,
)
const OWED = tune(
  `C#5:8 E5:8 | F5:12 D5:4 | B4:8 D5:8 | E5:12 C5:4 | A4:8 C5:8 | F5:8 D5:8 | D#5:8 F5:8 | E5:8 G#5:8`,
  P,
)
const A = { list: THEME, tune: DEVIL, slow: DEBT }
const B = { list: TURNS, tune: DEAL, slow: OWED }
const FORM = [A, A, B, A, B, A, A]

export default {
  title: "The Phone Again",
  after: "Paganini: Caprice No. 24",
  about:
    "The devil's own fiddle tune, slowed down until it has a limp, and passed around the strings.",
  ...{ bpm: 88, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 2.6 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ pattern: BREAKS.stumbling, thin: [4], fades: [6], calm: [2] },
      }),
      "plucked, off the record": dust.sings("pizz", [0, 1, 4, 6], {
        ...{ level: -2, rough: 1.1, hall: 0.4, pan: -0.2 },
      }),
      "violins, short bows": dust.sings("violinsShort", [2, 3, 5], {
        ...{ level: -2, up: 12, hall: 0.5, pan: -0.3 },
      }),
      "violas after them": {
        ...{ level: -8, hall: 0.7 },
        // They are three steps late, all the way.
        play: () =>
          dust.on([3, 5], (o, { tune: notes }) =>
            kit.line("violasShort", o + 3, notes.slice(0, -1), 0.8, {
              pan: 0.6,
            }),
          ),
      },
      "one violin": dust.sings("solo", [1, 4], {
        ...{ of: "slow", level: -1, up: 12, pan: 0.1 },
      }),
      "all the violins": dust.sings("violins", [3, 5], {
        ...{ of: "slow", level: -3, up: 12 },
      }),
      harpsichord: dust.rolls("harpsichord", [2, 4, 5], {
        ...{ from: 60, order: [0, 2, 1, 2, 3, 2, 1, 2], pan: 0.35 },
        ...{ level: -11, rough: 1 },
      }),
      "piano off the record": dust.chops("piano", [1, 2, 3, 5, 6], {
        ...{
          from: 52,
          rhythm: "x..o..o...o.o...",
          long: 2,
          level: -6,
          rough: 1.2,
        },
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5, 6], { from: 55 }),
      cellos: dust.moves("celli", [3, 4, 5, 6], { from: 52 }),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6]),
      bass: dust.bass([1, 2, 3, 5], { plays: BASSES.pushing }),
      "the devil, waiting": dust.held("choir", [4, 5], {
        ...{ from: 57, level: -12, hall: 1 },
      }),
      "it rings": dust.rolls("glockenspiel", [0, 3, 6], {
        ...{
          from: 81,
          order: [1, 1, -1, 1, 1, -1, -1, -1, ...Array(24).fill(-1)],
        },
        ...{ level: -16, pan: 0.5, hall: 0.9 },
      }),
      "a hand on the record": dust.scratches([1, 3, 4, 5]),
    }
  },
}
