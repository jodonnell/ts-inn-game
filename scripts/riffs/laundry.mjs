/*
 * Bach's Prelude in C minor, which goes round and round like a drum with a shoe in it. All
 * of its sixteenths are here, for once at a speed at which they can be folded.
 */
import { BREAKS, createDust, P } from "../dust.mjs"
import { chords, midi, tune } from "../orchestra.mjs"

const WASH = chords(
  "Cm:16 Fm/C:16 Bdim7/C:16 Cm:16 Ab/C:16 D7/C:16 G/B:16 Cm/Bb:16",
  P,
)
const SPIN = chords(
  "Abmaj7:16 Bb7/Ab:16 Eb/G:16 Cm:16 Fm7:16 D7/F#:16 G7:16 G7:16",
  P,
)
/** The figure of each bar, of its highest note, its middle one, that one's neighbour, and its lowest */
const turning = (text) =>
  text
    .trim()
    .split(/\s*\|\s*/)
    .flatMap((bar, i) => {
      const [top, middle, under, bottom] = bar.split(" ").map(midi)
      const once = [top, middle, under, middle, bottom, middle, under, middle]
      return [...once, ...once].map((m, k) => [i * 16 + k, m, 1])
    })
const WASHES = turning(
  "C5 Eb4 D4 C4 | C5 Ab4 G4 F4 | B4 F4 Eb4 D4 | C5 Eb4 D4 C4 | Eb5 Ab4 G4 Eb4 | D5 F#4 E4 D4 | D5 G4 F#4 D4 | C5 Eb4 D4 C4",
)
const SPINS = turning(
  "C5 Eb4 D4 C4 | D5 F4 Eb4 D4 | Eb5 G4 F4 Eb4 | Eb5 G4 F4 C4 | Eb5 Ab4 G4 F4 | D5 F#4 E4 D4 | D5 G4 F#4 D4 | D5 F4 Eb4 D4",
)
// Ours, over the top of it
const STEAM = tune(
  `G5:12 Eb5:4 | F5:8 Ab5:8 | F5:12 D5:4 | Eb5:16
   Ab5:12 G5:4 | F#5:12 A5:4 | G5:8 D5:8 | Eb5:8 C5:8`,
  P,
)
const SHEETS = tune(
  `Eb5:12 C5:4 | D5:8 F5:8 | G5:12 F5:4 | Eb5:16
   Ab5:12 F5:4 | F#5:8 A5:8 | G5:12 F5:4 | D5:8 B4:8`,
  P,
)
const A = { list: WASH, tune: STEAM, turns: WASHES }
const B = { list: SPIN, tune: SHEETS, turns: SPINS }
const FORM = [A, A, B, A, B, A, B]

export default {
  title: "Spin Cycle",
  after: "Bach: Prelude in C minor, from The Well-Tempered Clavier",
  about:
    "Bach in the washing machine: a piano that never stops turning, and strings that rise like steam.",
  ...{ bpm: 86, steps: FORM.length * P, phrase: P, swing: 0.08, hall: 2.8 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ pattern: BREAKS.stumbling, thin: [4], fades: [6], calm: [2] },
      }),
      "piano, off the record": dust.sings("piano", [0, 1, 2, 3, 4, 5, 6], {
        ...{ of: "turns", level: -2, rough: 1.1, hall: 0.35, long: 1.6 },
      }),
      "violas, turning": dust.sings("violasShort", [2, 3, 5], {
        ...{ of: "turns", level: -8, pan: 0.4, hall: 0.5 },
      }),
      "violins, turning": dust.sings("violinsShort", [5], {
        ...{ of: "turns", up: 12, level: -9, pan: -0.4, hall: 0.6 },
      }),
      "one violin": dust.sings("solo", [2, 4], { level: -1, pan: -0.1 }),
      "all the violins": dust.sings("violins", [3, 5], {
        ...{ level: -2, up: [0, 12] },
      }),
      "cellos with them": dust.sings("celli", [5], { level: -4, up: -12 }),
      "violins, held": dust.held("violins", [2, 4, 6], {
        from: 65,
        level: -10,
      }),
      "violas, held": dust.held("violas", [1, 2, 3, 4, 5, 6], { from: 55 }),
      "cellos' own tune": dust.moves("celli", [2, 3, 4, 6]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6]),
      bass: dust.bass([1, 2, 3, 5]),
      organ: dust.chops("organ", [3, 5], {
        ...{ from: 60, rhythm: "x.....x.........", long: 5, level: -11 },
        ...{ rough: 0.8, hall: 0.6 },
      }),
      "ghosts in the sheets": dust.held("choir", [4, 6], {
        ...{ from: 60, level: -10, hall: 1 },
      }),
      "buttons in the drum": dust.taps(
        [2, 3, 5],
        { woodblock: "..-...o..-....-.", lowBlock: "......-....o...." },
        { level: -15, rough: 1, hall: 0.5 },
      ),
      "a hand on the record": dust.scratches([1, 3, 5]),
    }
  },
}
