/*
 * Chopin's funeral march for somebody who only leaves the inn. The bell and the two chords
 * of the left hand are his, and so is the rhythm, which our second half keeps to.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const MARCH = chords(
  `Bbm:8 Gb/Bb:8 | Bbm:8 Gb/Bb:8 | Bbm:8 Gb/Bb:8 | Bbm:8 Gb:4 Bbm:4
   Db:16 | Ab/C:16 | Gb:16 | F7:16`,
  P,
)
const HYMN = chords(
  "Gbmaj7:16 Db/F:16 Ebm7:16 Bbm/Db:16 Gbmaj7:16 Ab7:16 F7/A:16 Bbm:16",
  P,
)
const STEPS = tune(
  `Bb4:4 Bb4:3 Bb4:1 Bb4:8 | Bb4:4 Bb4:3 Bb4:1 Bb4:8 | Bb4:4 Bb4:3 Bb4:1 Bb4:8
   Db5:3 C5:1 C5:3 Bb4:1 Bb4:3 A4:1 Bb4:4 | F5:4 F5:3 F5:1 F5:8
   Eb5:4 Eb5:3 Eb5:1 Eb5:8 | Db5:4 Db5:3 Db5:1 Db5:4 Bb4:4 | C5:8 A4:8`,
  P,
)
// Ours
const KIND = tune(
  `Bb4:8 Db5:4 F5:4 | Ab5:12 F5:4 | Gb5:8 Eb5:4 Db5:4 | F5:12 Db5:4
   Bb4:8 Db5:4 F5:4 | Gb5:8 C5:8 | Eb5:8 C5:4 A4:4 | Bb4:16`,
  P,
)
const A = { list: MARCH, tune: STEPS }
const B = { list: HYMN, tune: KIND }
const FORM = [A, A, B, A, B, A, A]

export default {
  title: "Checking Out",
  after: "Chopin: Funeral March, from the Sonata in B flat minor",
  about:
    "A funeral march with a drummer who won't take it seriously, and a bell that does.",
  ...{ bpm: 82, steps: FORM.length * P, phrase: P, swing: 0.1, hall: 3.2 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    const { play } = kit
    return {
      "the break": dust.drums([1, 2, 3, 5], {
        ...{ pattern: BREAKS.marching, thin: [4], fades: [6], calm: [2] },
      }),
      "left hand, off the record": dust.chops("piano", [0, 1, 2, 3, 4, 5, 6], {
        ...{ from: 49, rhythm: "x...o...x...o...", long: 3.6, rough: 1.2 },
      }),
      "cellos, marching": dust.chops("celliShort", [1, 3, 5], {
        ...{ from: 41, count: 2, rhythm: "x..ox...x..ox.oo", long: 1.5 },
        ...{ level: -7, cut: 60 },
      }),
      horns: dust.sings("horn", [1, 3], { level: -2, up: -12, hall: 0.8 }),
      "one violin": dust.sings("solo", [2, 3], { level: -1, pan: -0.2 }),
      "all the violins": dust.sings("violins", [4, 5], {
        ...{ level: -2, up: [0, 12], hall: 0.8 },
      }),
      "violas, held": dust.held("violas", [2, 3, 4, 5, 6], { from: 56 }),
      "cellos, held": dust.moves("celli", [2, 4, 6]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5, 6], { every: 8 }),
      bass: dust.bass([1, 2, 3, 5], { plays: BASSES.halves }),
      mourners: dust.held("choir", [0, 4, 5, 6], {
        from: 58,
        level: -10,
        hall: 1,
      }),
      "music box, from the luggage": dust.sings("musicBox", [0, 6], {
        ...{ level: -11, up: 12, rough: 1, hall: 0.9 },
      }),
      "the bell": {
        ...{ level: -11, hall: 1 },
        play: () =>
          dust.on([0, 1, 3, 5, 6], (o) => {
            for (const s of [0, 32]) play.churchBell(o + s, 58, 16)
          }),
      },
      "the big drum": {
        ...{ level: -9, cut: 28, hall: 0.8 },
        play: () =>
          dust.on([0, 3, 4, 5], (o) => {
            for (let s = 0; s < P; s += 32) play.bigDrum(o + s, 0.8)
          }),
      },
      "a hand on the record": dust.scratches([1, 3, 5]),
    }
  },
}
