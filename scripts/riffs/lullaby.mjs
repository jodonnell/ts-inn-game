/*
 * The lullaby of Brahms, for a house full of children that aren't yours. Its two upbeats
 * come before each round.
 */
import { BASSES, BREAKS, createDust, P } from "../dust.mjs"
import { chords, tune } from "../orchestra.mjs"

const CRADLE = chords(
  "Eb:16 Eb/G:16 Cm:16 Bb7/D:16 Fm:16 Bb7/Ab:16 Bb7:16 Eb:16",
  P,
)
const DREAM = chords(
  "Ab:16 Eb/G:16 Fm:16 Eb/Bb:16 Ab:16 Cm:16 Fm:8 Bb7:8 Eb:16",
  P,
)
/** The same tune where the dream turns odd */
const ODD = chords(
  "Cm:16 Gm/Bb:16 Abmaj7:16 Bb7:16 Fm7:16 D7b5/Ab:16 G7:16 Cm:16",
  P,
)
const HUSH = tune(
  `Bb4:7 G4:1 G4:8 | Bb4:12 G4:2 Bb4:2 | Eb5:6 D5:6 C5:4 | C5:6 Bb4:6 F4:2 G4:2
   Ab4:6 F4:6 F4:2 G4:2 | Ab4:12 F4:2 Ab4:2 | D5:2 C5:2 Bb4:6 D5:6 | Eb5:16`,
  P,
)
const GOODNIGHT = tune(
  `Eb5:12 C5:2 Ab4:2 | Bb4:12 G4:2 Eb4:2 | Ab4:6 Bb4:4 C5:6 | Bb4:12 Eb4:2 Eb4:2
   Eb5:12 C5:2 Ab4:2 | Bb4:4 G4:12 | Ab4:8 F4:8 | Eb4:16`,
  P,
)
// Ours
const AWAKE = tune(
  `G5:8 Eb5:8 | D5:12 Bb4:4 | C5:8 Eb5:8 | D5:8 F5:8
   Ab5:12 F5:4 | F#5:8 D5:8 | F5:8 D5:4 B4:4 | C5:16`,
  P,
)
const A = { list: CRADLE, tune: HUSH, before: "G4:2 G4:2" }
const B = { list: DREAM, tune: GOODNIGHT, before: "Eb4:2 Eb4:2" }
const C = { list: ODD, tune: AWAKE }
const FORM = [A, A, B, C, A, B]

export default {
  title: "Not My Children",
  after: "Brahms: Lullaby",
  about:
    "A music box and a very tired drummer. It has one bad dream, and then it goes back to sleep. For the night.",
  ...{ bpm: 78, steps: FORM.length * P, phrase: P, swing: 0.18, hall: 3.4 },
  layers(kit) {
    const dust = createDust(kit, FORM)
    /** The tune with the upbeats of each round, but for the first, which has no before */
    const sings = (inst, rounds, how) => {
      const layer = dust.sings(inst, rounds, how)
      return {
        ...layer,
        play() {
          layer.play()
          dust.on(rounds, (o, { before }) => {
            if (before && o > 0)
              kit.line(inst, o - 4, tune(before), 0.9, {
                ...{ up: [how.up ?? 0].flat()[0], pan: how.pan },
              })
          })
        },
      }
    }
    return {
      "the break": dust.drums([1, 2, 4], {
        ...{ level: 0, leads: 0.4, pattern: BREAKS.lazy, calm: [1, 2, 4] },
        thin: [3],
      }),
      "music box, off the record": sings("musicBox", [0, 1, 5], {
        ...{ level: -3, up: 12, rough: 0.9, hall: 0.8, pan: -0.1 },
      }),
      "soft piano": dust.rolls("piano", [0, 1, 2, 3, 4, 5], {
        ...{ from: 51, order: [0, -1, 2, -1, 1, -1, 2, -1], long: 2.5 },
        ...{ level: -4, rough: 1.1, hall: 0.45 },
      }),
      "one violin": sings("solo", [2, 3], { level: -1, pan: -0.15 }),
      "all the violins": sings("violins", [4], { level: -2, up: [0, 12] }),
      "one cello": sings("cello", [4], { level: -5, up: -12, pan: 0.25 }),
      "violins, held": dust.held("violins", [3, 5], { from: 65, level: -10 }),
      "violas, held": dust.held("violas", [1, 2, 3, 4, 5], { from: 55 }),
      "cellos' own tune": dust.moves("celli", [2, 3, 5]),
      basses: dust.roots("basses", [0, 2, 3, 4, 5]),
      bass: dust.bass([1, 2, 4], { plays: BASSES.lazy }),
      rhodes: dust.rolls("rhodes", [2, 4], {
        ...{
          from: 65,
          order: [0, -1, 2, 1, -1, 3, -1, 2],
          long: 2,
          level: -10,
        },
      }),
      "somebody else's children": dust.held("choir", [3, 4, 5], {
        ...{ from: 63, level: -11, hall: 1 },
      }),
      "a mobile over the bed": dust.rolls("celesta", [2, 3, 4], {
        ...{ from: 82, order: [0, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1] },
        ...{ level: -15, pan: 0.5, hall: 1 },
      }),
      "second drummer": dust.taps([2, 4], { brush: "..x...x...x...xo" }),
      "a hand on the record": dust.scratches([1], { level: -15 }),
    }
  },
}
