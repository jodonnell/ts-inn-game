/*
 * Dido's lament. Its bass sinks by half tones and starts over, whatever is sung on top, as
 * a sampler would have it: Purcell only had to wait three hundred years for the drums.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const GROUND = chords(
  "Gm:16 D7/F#:16 Dm/F:16 C/E:16 Eb:16 D7:16 Cm:8 D7:8 Gm:16",
  P,
)
const LAID = tune(
  `r:4 G4:4 A4:4 Bb4:4 | Bb4:4 A4:12 | A4:4 D5:8 D5:4 | C5:8 C5:2 Bb4:2 C5:4
   Bb4:8 G4:8 | A4:8 F#4:8 | Eb5:4 C5:4 A4:4 F#4:4 | G4:16`,
  P,
)
const REMEMBER = tune(
  `r:8 D5:2 D5:4 D5:2 | D5:16 | r:8 D5:2 D5:4 D5:2 | D5:4 C5:12
   G5:12 F5:4 | D5:4 C5:4 A4:4 C5:4 | Eb5:8 D5:4 C5:4 | Bb4:16`,
  P,
)
/** The bass itself, for the cellos to be heard with it */
const SINKS = tune(
  `G3:16 | F#3:16 | F3:16 | E3:16 | Eb3:16 | D3:16 | C3:8 D3:8 | G2:16`,
  P,
)
const A = { list: GROUND, tune: LAID, sinks: SINKS }
const B = { ...A, tune: REMEMBER }
const FORM = [A, A, B, A, B, B, A]

export default {
  title: "Remember Me at Reception",
  after: "Purcell: When I am laid in earth, from Dido and Aeneas",
  about:
    "A bass that keeps sinking, a violin that asks to be remembered, and a very sorry drummer.",
  ...{ bpm: 80, steps: FORM.length * P, phrase: P, swing: 0.14, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ pattern: BREAKS.lazy, thin: [4], fades: [6], calm: [2] },
      }),
      "cellos, sinking": dust.sings("celli", [0, 1, 2, 3, 4, 5, 6], {
        ...{ of: "sinks", level: -3, cut: 60, hall: 0.5 },
      }),
      "piano off the record": dust.chops("piano", [1, 2, 3, 4, 5, 6], {
        ...{ from: 55, rhythm: "..o...o...o...o.", long: 2.5, rough: 1.2 },
        level: -5,
      }),
      "one violin": dust.sings("solo", [1, 2], { level: 0, up: 12, pan: -0.1 }),
      "a clarinet from the bar": dust.sings("clarinet", [3], {
        ...{ level: -3, pan: 0.3 },
      }),
      "all the violins": dust.sings("violins", [3, 5], { level: -2, up: 12 }),
      "those who remember": dust.sings("choir", [4, 5], {
        ...{ level: -4, hall: 1 },
      }),
      "violins, held": dust.held("violins", [2, 4, 5, 6], {
        ...{ from: 67, level: -10 },
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5, 6], { from: 57 }),
      "violas adrift": dust.rolls("violasShort", [3, 5], {
        ...{ from: 62, order: [1, 0, 2, -1, 1], pan: 0.6 },
        ...{ level: -10, hall: 0.8 },
      }),
      basses: dust.roots("basses", [2, 3, 4, 5, 6], { every: 8 }),
      bass: dust.bass([1, 2, 3, 5], { plays: BASSES.lazy }),
      rhodes: dust.rolls("rhodes", [2, 5], {
        ...{ from: 65, order: [0, -1, 2, 1, -1, 3, -1, 2], long: 2 },
        level: -11,
      }),
      "keys on their hooks": dust.rolls("celesta", [0, 3, 4, 6], {
        ...{
          from: 79,
          order: [1, -1, -1, -1, 2, -1, -1, 0, -1, -1, -1, -1, 3],
        },
        ...{ level: -15, pan: 0.5, hall: 1 },
      }),
      "second drummer": dust.taps([3, 5], {
        ...{ highSnare: "...-..o....-.o.-", tambourine: "..x...x...x...xo" },
      }),
      "a hand on the record": dust.scratches([1, 3, 5]),
    }
  },
}
