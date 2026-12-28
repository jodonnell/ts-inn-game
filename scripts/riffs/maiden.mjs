/*
 * Schubert's Death and the Maiden: he knocks, long, short, short, long, long, on a night with
 * wind, and waits. He has time. It is heard outside: see streetMusic.ts.
 */
import { chords, voicing } from "../orchestra.mjs"
import { closeIn, hurry, layAir, scraps } from "../sparse.mjs"

const ALL = 256
const KNOCK = [
  [0, 3.6, 1],
  [4, 1.6, 0.6],
  [6, 1.6, 0.6],
  [8, 3.6, 0.9],
  [12, 7, 0.8],
]
/** When he knocks, and what the chord is */
const KNOCKS = chords("Dm:60 Gm/Bb:52 Em7b5/G:24 A:44 Dm:76", ALL)
const WAVES = [
  [84, 111],
  [206, 251],
]

export default {
  title: "He Has Time",
  after: "Schubert: Death and the Maiden",
  about:
    "Wind, and somebody who knocks on low strings, waits, and knocks again. He is very polite about it.",
  ...{ bpm: 60, steps: ALL, phrase: 64, hall: 4.5 },
  stems: {
    dread: ["a knock", "wind"],
    pulse: ["a second hand", "a heart", "somebody behind it"],
    break: ["scraps of a break", "bass"],
    chase: ["fists", "all of them", "drums"],
    lure: ["he sings", "harp"],
  },
  layers(kit) {
    const { play, roll } = kit
    const knock = (f) => {
      for (const chord of KNOCKS)
        for (const [s, l, g] of KNOCK) f(chord.at + s, chord, l, g)
    }
    return {
      "a knock": {
        ...{ level: 0, cut: 40, hall: 0.7 },
        play: () =>
          knock((s, chord, l, g) => {
            voicing(chord, 45, 3).forEach((m, i) =>
              play.celliShort(s, m, l, g, -0.3 + 0.3 * i),
            )
            play.basses(s, voicing(chord, 33, 1), l, 0.5 * g)
            play.celli(s, voicing(chord, 45, 2), l, 0.6 * g)
          }),
      },
      wind: {
        ...{ level: -13, cut: 80, hall: 0.2 },
        play: () => layAir(kit, "wind", ALL),
      },
      "a second hand": {
        ...{ level: -3, cut: 60, hall: 1 },
        // It answers, from further off and not as patient.
        play: () => {
          for (const { at } of KNOCKS.slice(0, 4))
            for (const [s, , g] of KNOCK)
              play.pizz(at + 26 + s * 0.8, 50, 3, g, 0.6)
        },
      },
      "a heart": {
        ...{ level: -4, cut: 26, hall: 0.3 },
        play: () => {
          for (const { at, steps } of KNOCKS)
            for (let s = at + 20; s < at + steps - 6; s += 6) {
              play.bigDrum(s, 0.9)
              play.bigDrum(s + 1.3, 0.5)
            }
        },
      },
      "somebody behind it": {
        ...{ level: -10, cut: 60, hall: 0.9 },
        play: () => {
          for (const [s, m] of [
            [30, 57],
            [128, 58],
            [172, 56],
          ]) {
            play.violas(s, m, 15, 0.6, -0.4)
            play.violas(s + 4, m + 1, 11, 0.5, 0.4)
          }
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 35, rough: 1.8, hall: 0.12 },
        // The knock is in the kick drum.
        play: () =>
          scraps(
            kit,
            [
              [32, 16],
              [80, 30],
              [152, 16],
              [196, 54],
            ],
            ["x...o.o.x...x...", "........x..-..-.", "x.-.x.-.x.-.x.o."],
            { hat: "ride" },
          ),
      },
      bass: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          for (const [s, m, l] of [
            ...[
              [32, 38, 12],
              [80, 34, 12],
              [96, 34, 12],
              [152, 33, 12],
            ],
            ...[
              [196, 38, 12],
              [212, 34, 12],
              [228, 33, 12],
              [244, 37, 6],
            ],
          ])
            play.bass(s, m, l)
        },
      },
      fists: {
        ...{ level: 0, cut: 60, hall: 0.3 },
        play: () => {
          for (const wave of WAVES)
            hurry(
              wave,
              4,
              (s, g) => {
                for (const m of [38, 50, 53, 57]) play.celliShort(s, m, 1, g)
                play.dum(s, g)
              },
              { faster: 0.9, least: 2 / 3 },
            )
        },
      },
      "all of them": {
        ...{ level: -3, hall: 0.6 },
        play: () => {
          for (const wave of WAVES)
            closeIn(play.violins, wave, [74, 77, 81, 82, 85, 86], 5)
        },
      },
      drums: {
        ...{ level: -3, cut: 30, hall: 0.5 },
        play: () => {
          for (const [from, until] of WAVES)
            roll("timpani", until, until - from)
        },
      },
      "he sings": {
        ...{ level: 0, hall: 1 },
        // "Give me your hand", in major
        play: () => {
          for (const o of [18, 124, 166])
            for (const [s, m, l] of [
              [0, 62, 4],
              [4, 62, 2],
              [6, 62, 2],
              [8, 66, 4],
              [12, 64, 4],
              [16, 62, 9],
            ])
              play.solo(o + s, m + 12, l, 0.8, -0.2)
        },
      },
      harp: {
        ...{ level: -5, hall: 1 },
        play: () => {
          for (const o of [18, 124, 166])
            [62, 69, 74, 78, 81, 86].forEach((m, i) =>
              play.harp(o + 12 + i * 1.5, m, 4, 0.9 - 0.08 * i, 0.4),
            )
        },
      },
    }
  },
}
