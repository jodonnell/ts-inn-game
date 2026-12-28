/*
 * Mozart's Lacrimosa, over a break that limps in twelve: sighs that never get their breath, and
 * then a line that climbs by half tones for as long as it can. The oldest tune about the last
 * day of all tolls under it. It is heard outside, in stems as the Erlking is: see streetMusic.ts.
 */
import { bassOf, chords, tune, voicing } from "../orchestra.mjs"

/** Steps in a round of eight bars, */
const P = 128
/** and in one of the twelve beats of a bar */
const E = 4 / 3
/** The first round goes by the chant, */
const TOLLS = chords(
  "Dm:16 A7/C#:16 Dm:16 Gm/Bb:16 | Em7b5/G:16 Am/C:16 Bb:16 A7sus:16",
  P,
)
/** and the second by the line that climbs. */
const CLIMBS = chords(
  "Dm:16 A7/C#:16 D7b9/C:16 Gm/Bb:16 | E7b9/B:16 A7/C#:16 Gm/Bb:16 A7b9:16",
  P,
)
const BOTH = [...TOLLS, ...CLIMBS.map((each) => ({ ...each, at: each.at + P }))]

/** Dies irae, dies illa: one note a bar */
const DIES_IRAE = tune("F4:16 E4:16 F4:16 D4:16 E4:16 C4:16 D4:16 D4:16", P)
const CLIMB = tune("D5:16 E5:16 F#5:16 G5:16 G#5:16 A5:16 Bb5:16 C#6:16", P)
/** What every child can sing, and Mozart wrote variations on, but in minor */
const TWINKLE = tune(
  `D5:4 D5:4 A5:4 A5:4 | Bb5:4 Bb5:4 A5:8 | G5:4 G5:4 F5:4 F5:4 | E5:4 E5:4 D5:8
   A5:4 A5:4 G5:4 G5:4 | F5:4 F5:4 E5:8 | A5:4 A5:4 G5:4 G5:4 | F5:4 F5:4 E5:8`,
  P,
)
const LOST = tune(
  `D5:4 D5:4 A5:4 A5:4 | Bb5:4 Bb5:4 A5:8 | A5:4 A5:4 F#5:4 F#5:4 | G5:4 G5:4 D5:8
   G#5:4 G#5:4 B5:4 B5:4 | A5:4 A5:4 E5:8 | Bb5:4 Bb5:4 D6:4 D6:4 | C#6:4 C#6:4 r:8`,
  P,
)
const ALL = [0, 1]

export default {
  title: "Full of Tears",
  after: "Mozart: Requiem, Lacrimosa, with the Dies irae",
  about:
    "A funeral that somebody is late for: a bell, sighing strings, a break that limps, and a choir that climbs.",
  ...{ bpm: 66, steps: 2 * P, phrase: P / 2, hall: 3.8 },
  stems: {
    dread: ["the floor", "a bell far off", "breath", "a heart", "the needle"],
    pulse: ["sighs", "steps", "a deep bass"],
    break: ["kick", "snare", "ride", "bass", "organ off the record"],
    chase: ["the choir climbs", "bows", "horns", "drums"],
    lure: ["twinkle", "a child", "a glass harp"],
  },
  layers(kit) {
    const { play, line, pad, low, beat, chop } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    /** A rhythm of twelve to a bar */
    const twelve = (inst, rhythm, g = 1, o = 0, steps = 2 * P) =>
      beat(inst, o, steps, rhythm, g, E)
    return {
      "the floor": {
        ...{ level: 0, cut: 24, hall: 0.3 },
        play: () => {
          for (const chord of BOTH) {
            const m = chord.at < P ? 38 : bassOf(chord)
            play.sub(chord.at, m, 16, 0.6)
            play.growl(chord.at, m, 16, 0.4)
          }
        },
      },
      "a bell far off": {
        ...{ level: -7, cut: 60, hall: 1 },
        play: () => line("churchBell", 0, DIES_IRAE),
      },
      breath: {
        ...{ level: -7, cut: 60, hall: 1 },
        play: () => {
          pad("celli", 0, BOTH, { low: 45, count: 1 })
          // Two that are half a tone apart, and won't make way
          for (const [s, m] of [
            [48, 62],
            [112, 64],
            [176, 62],
            [240, 64],
          ]) {
            play.violas(s, m, 14, 0.5, -0.5)
            play.violas(s + 3, m + 1, 11, 0.4, 0.5)
          }
        },
      },
      "a heart": {
        ...{ level: -4, cut: 26, hall: 0.25 },
        play: () => twelve("bigDrum", "x.o........."),
      },
      "the needle": {
        ...{ level: -20, hall: 0 },
        play: () => on(ALL, (o) => play.crackle(o, P)),
      },
      sighs: {
        ...{ level: 0, cut: 90, hall: 0.7 },
        play: () => {
          for (const chord of BOTH) {
            const notes = voicing(chord, 62, 3)
            for (let i = 0; i < 4; i++) {
              const m = notes[[0, 1, 2, 1][i]]
              const s = chord.at + i * 4 + E
              // It leans on the half tone above, and gives way.
              play.violins(s, m + 1, E, 1, -0.2)
              play.violins(s + E, m, E, 0.65, -0.2)
              play.violas(s + E, m - 12, E, 0.6, 0.3)
            }
          }
        },
      },
      steps: {
        ...{ level: -4, cut: 45, hall: 0.4 },
        play: () => {
          for (const chord of BOTH)
            for (let i = 0; i < 4; i++)
              play.pizz(
                chord.at + i * 4,
                bassOf(chord, 38) - (i === 2 ? 12 : 0),
                3,
                1,
                0,
              )
        },
      },
      "a deep bass": {
        ...{ level: -8, cut: 26, hall: 0 },
        play: () => low("sub", 0, BOTH, [[0, 1, 9, 0.7]]),
      },
      kick: {
        ...{ level: -1, cut: 32, rough: 1.8, hall: 0.12 },
        play: () => twelve("oldKick", "x....x.o....x....x.x...."),
      },
      snare: {
        ...{ level: -2, rough: 2, hall: 0.3 },
        play: () => {
          twelve("oldSnare", "......x..-......-.x..-.o")
          // It trips at the end of each round.
          on(ALL, (o) => {
            for (let i = 0; i < 6; i++)
              play.highSnare(o + P - 4 + (i * 2) / 3, 0.35 + i * 0.1)
          })
        },
      },
      ride: {
        ...{ level: -11, rough: 1.2, hall: 0.2 },
        play: () => twelve("ride", "x.-o.-x.-o.o"),
      },
      bass: {
        ...{ level: -3, cut: 30, hall: 0 },
        play: () =>
          low("bass", 0, BOTH, [
            [0, 1, 5],
            [5 * E, 1, E, 0.7],
            [7 * E, 1, 3, 0.8],
            [11 * E, "<", E, 0.6],
          ]),
      },
      "organ off the record": {
        ...{ level: -8, rough: 1.4, hall: 0.6 },
        play: () =>
          chop("organ", 0, BOTH, "x.......o.......", {
            ...{ low: 50, count: 3, long: 6 },
          }),
      },
      "the choir climbs": {
        ...{ level: 0, hall: 0.9 },
        play: () => {
          pad("choir", 0, BOTH, { low: 57, count: 3 })
          line("choir", P, CLIMB, 1.2)
          line("violins", P, CLIMB, 0.9, { pan: 0.1 })
          line("violins", 0, DIES_IRAE, 0.6, { up: 24 })
        },
      },
      bows: {
        ...{ level: -1, cut: 80, hall: 0.3 },
        play: () => {
          for (const chord of BOTH) {
            const notes = voicing(chord, 50, 3)
            for (let i = 0; i < 24; i++) {
              // Twice as fast once it climbs
              if (chord.at < P && i % 2) continue
              const g = i % 6 === 0 ? 1 : 0.55
              const s = chord.at + (i * E) / 2
              play.spiccato(s, notes[i % 6 ? 0 : 1], 0.6, g, -0.3)
              play.celliShort(s, notes[0] - 12, 0.6, 0.6 * g, 0.3)
            }
          }
        },
      },
      horns: {
        ...{ level: -4, hall: 0.8 },
        play: () => {
          line("horn", 0, DIES_IRAE)
          line("tuba", 0, DIES_IRAE, 0.7, { up: -24 })
          for (const chord of CLIMBS)
            play.horn(P + chord.at, voicing(chord, 55, 2), 14, 0.8)
        },
      },
      drums: {
        ...{ level: -3, cut: 30, hall: 0.6 },
        play: () => {
          twelve("timpani", "x.....o..ooo")
          for (const o of [P, 2 * P]) {
            kit.roll("bigDrum", o, 16, 0.9)
            play.swell(o, 32)
          }
        },
      },
      twinkle: {
        ...{ level: 0, rough: 0.6, hall: 1 },
        play: () => {
          line("musicBox", 0, TWINKLE, 1, { pan: -0.3 })
          line("musicBox", P, LOST, 1, { pan: -0.3 })
          line("glockenspiel", P, LOST, 0.4, { up: 12, pan: 0.4 })
        },
      },
      "a child": {
        ...{ level: -5, hall: 1 },
        // It hums along, too late.
        play: () =>
          on(ALL, (o, i) =>
            line(
              "flute",
              o,
              (i ? LOST : TWINKLE)
                .filter((_, k) => k % 7 > 3)
                .map(([s, m, l]) => [s + 1, m, l - 1]),
              0.8,
              { pan: 0.35 },
            ),
          ),
      },
      "a glass harp": {
        ...{ level: -9, hall: 1 },
        play: () => pad("vibraphone", 0, BOTH, { low: 69, count: 2, g: 0.7 }),
      },
    }
  },
}
