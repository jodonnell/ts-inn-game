/*
 * The tune of Swan Lake, on an oboe as it should be, over the kind of flood that comes
 * through the ceiling.
 */
import { BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const LAKE = chords(
  `Bm:16 D/A:16 Gmaj7:16 Em:16 | Bm:16 Gmaj7:16 Bm/F#:8 G:8 Em:8 F#7:8`,
  P,
)
const RISING = chords(
  "A7/C#:16 D:16 Em:16 F#m:16 G:16 Bm/F#:16 C#m7b5:16 F#7:16",
  P,
)
const SWAN = tune(
  `F#5:8 B4:2 C#5:2 D5:2 E5:2 | F#5:6 D5:2 F#5:6 D5:2
   F#5:6 B4:2 D5:2 B4:2 G4:2 D5:2 | B4:10 E5:2 D5:2 C#5:2
   F#5:8 B4:2 C#5:2 D5:2 E5:2 | F#5:6 D5:2 F#5:6 D5:2
   F#5:6 B4:2 D5:2 B4:2 G4:2 D5:2 | B4:8 C#5:4 A#4:4`,
  P,
)
// Ours: it climbs as his does.
const WATER = tune(
  `E5:8 D5:4 C#5:4 | F#5:12 D5:4 | G5:8 F#5:4 E5:4 | A5:12 F#5:4
   B5:8 A5:4 G5:4 | F#5:8 E5:4 D5:4 | C#5:12 D5:4 | C#5:8 A#4:8`,
  P,
)
const A = { list: LAKE, tune: SWAN }
const B = { list: RISING, tune: WATER }
const FORM = [A, A, B, A, B, A]

export default {
  title: "Lake in the Lobby",
  after: "Tchaikovsky: Swan Lake",
  about:
    "The swan, an oboe and a harp, ankle deep, with a break that wades in after them.",
  ...{ bpm: 82, steps: FORM.length * P, phrase: P, swing: 0.12, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    const { play } = kit
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{ pattern: BREAKS.stumbling, thin: [3], fades: [5], calm: [1] },
      }),
      "harp, off the record": dust.rolls("harp", [0, 1, 2, 3, 4, 5], {
        ...{ from: 54, order: [0, 1, 2, 3, 4, 3, 2, 1], pan: -0.25 },
        ...{ level: -4, rough: 0.8, hall: 0.5 },
      }),
      ripples: dust.rolls("harp", [2, 3, 4], {
        ...{ from: 71, order: [2, -1, 0, 1, -1, 3, -1], pan: 0.6 },
        ...{ level: -10, hall: 0.9 },
      }),
      oboe: dust.sings("oboe", [1, 3], { level: -1, pan: 0.1, hall: 0.8 }),
      "one violin": dust.sings("solo", [2], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [4], {
        ...{ level: -1, up: [0, 12] },
      }),
      "all the violins, once more": dust.sings("violins", [5], { level: -5 }),
      "violins, shivering": {
        ...{ level: -11, hall: 0.8 },
        play: () =>
          dust.on([0, 1, 3, 4], (o, { list }) =>
            kit.chop("violinsShort", o, list, "xo-oxo-o", {
              ...{ low: 66, count: 2, long: 0.7 },
            }),
          ),
      },
      "violas, held": dust.held("violas", [2, 3, 4, 5], { from: 57 }),
      cellos: dust.moves("celli", [1, 2, 3, 4, 5], { from: 54 }),
      horns: dust.held("horn", [4], { from: 54, level: -10, hall: 0.8 }),
      basses: dust.roots("basses", [0, 2, 3, 4, 5]),
      bass: dust.bass([1, 2, 4]),
      piano: dust.chops("piano", [1, 2, 4], {
        ...{
          from: 55,
          rhythm: "x.....o...x.....",
          long: 5,
          level: -7,
          rough: 1.1,
        },
      }),
      "the other swans": dust.held("choir", [3, 4], {
        ...{ from: 59, level: -11, hall: 1 },
      }),
      "something falls in": {
        ...{ level: -10, cut: 28, hall: 1 },
        play: () => {
          for (const i of [0, 3, 5]) play.timpani(i * P, 0.8, 35)
          kit.roll("timpani", 4 * P, 32, 0.6)
        },
      },
      "a hand on the record": dust.scratches([1, 4]),
    }
  },
}
