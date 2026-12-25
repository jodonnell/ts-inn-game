/*
 * Chopin's Raindrop Prelude. One note drips all the way through, in the sun as in the
 * storm, and here it does into a bucket.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, midi, tune } from "../orchestra.mjs"

const DRIZZLE = chords(
  "Db:16 Ab7/C:16 Bbm:16 Ab7:16 Gbmaj7:16 Db/F:16 Ebm7:16 Ab7:16",
  P,
)
const STORM = chords(
  "C#m:16 G#7/D#:16 C#m/E:16 G#7:16 A:16 E/G#:16 D#m7b5/F#:16 G#7:16",
  P,
)
const DROPS = tune(
  `F5:6 Db5:2 Ab4:8 | Ab4:4 C5:4 Eb5:4 Gb5:4 | F5:6 Eb5:2 Db5:8 | C5:4 Eb5:4 Db5:2 C5:6
   Db5:6 Bb4:2 F5:8 | F5:6 Db5:2 Ab4:8 | Bb4:4 Db5:4 Eb5:4 Gb5:4 | F5:2 Eb5:6 C5:8`,
  P,
)
const MONKS = tune(
  `C#4:12 D#4:4 | D#4:16 | E4:12 F#4:4 | D#4:16
   C#4:8 E4:8 | B3:8 E4:8 | F#4:8 A4:8 | G#4:16`,
  P,
)
// Ours, for the storm to have something above it
const GUTTER = tune(
  `G#5:12 E5:4 | F#5:8 D#5:8 | G#5:12 C#6:4 | B#5:8 G#5:8
   A5:12 E5:4 | G#5:8 B5:8 | A5:8 F#5:8 | D#5:8 F#5:8`.replace("B#5", "C6"),
  P,
)
const A = { list: DRIZZLE, tune: DROPS }
const B = { list: STORM, tune: GUTTER, monks: MONKS }
const FORM = [A, A, B, B, A, A]

export default {
  title: "The Bucket",
  after: "Chopin: Prelude in D flat, Op. 28 No. 15",
  about:
    "A drip that never stops, first in the sun and then in the storm, and somebody who has put drums to it.",
  ...{ bpm: 78, steps: FORM.length * P, phrase: P, swing: 0.14, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    const { play } = kit
    const drip = midi("Ab4")
    return {
      "the break": dust.drums([1, 3, 4], {
        ...{ pattern: BREAKS.lazy, thin: [2], fades: [5] },
      }),
      "the drip, off the record": {
        ...{ level: -3, rough: 1.2, hall: 0.5 },
        play: () =>
          dust.on([0, 1, 2, 3, 4, 5], (o) => {
            for (let s = 0; s < P; s += 2)
              play.pizz(o + s, drip, 2, s % 8 ? 0.7 : 1, -0.2)
          }),
      },
      "the drip, in the storm": {
        ...{ level: -6, hall: 0.6 },
        play: () =>
          dust.on([2, 3], (o) => {
            for (let s = 0; s < P; s += 2) {
              const g = 0.5 + (0.5 * s) / P
              play.piano(o + s, [drip, drip + 12], 1.8, g, 0.2)
            }
          }),
      },
      "piano tune": dust.sings("piano", [0, 1, 5], { level: -1, hall: 0.6 }),
      "one violin": dust.sings("solo", [4], { level: -1, pan: -0.15 }),
      "all the violins": dust.sings("violins", [3, 4], { level: -2 }),
      "cellos, like monks": dust.sings("celli", [2, 3], {
        ...{ of: "monks", level: -2, up: [-12, 0], cut: 60 },
      }),
      "left hand": dust.rolls("piano", [0, 1, 4, 5], {
        ...{ from: 49, order: [0, -1, 1, -1, 2, -1, 1, -1], long: 2 },
        ...{ level: -6, rough: 1, hall: 0.4 },
      }),
      "violins, held": dust.held("violins", [4, 5], { from: 65, level: -10 }),
      "violas, held": dust.held("violas", [1, 2, 3, 4, 5], { from: 56 }),
      "cellos, held": dust.moves("celli", [1, 4, 5]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5]),
      bass: dust.bass([1, 3, 4], { plays: BASSES.lazy }),
      "monks, really": dust.sings("choir", [3], {
        ...{ of: "monks", level: -8, hall: 1 },
      }),
      "other drips": dust.rolls("celesta", [0, 1, 4, 5], {
        ...{
          from: 80,
          order: [2, -1, -1, -1, 0, -1, -1, 3, -1, -1, -1, 1, -1],
        },
        ...{ level: -14, pan: 0.5, hall: 1 },
      }),
      thunder: {
        ...{ level: -9, cut: 28, hall: 1 },
        play: () => {
          play.bigDrum(2 * P, 0.9)
          kit.roll("timpani", 3 * P, 48, 0.8)
          play.bigDrum(3.5 * P, 0.8)
        },
      },
      "a hand on the record": dust.scratches([1, 3, 4]),
    }
  },
}
