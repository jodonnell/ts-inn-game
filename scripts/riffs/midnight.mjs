/*
 * Saint-Saens's Danse macabre: a harp strikes twelve, on one note. Here it takes its time, a
 * radio in some empty house has no station, and the twelfth doesn't come. It is heard outside: see streetMusic.ts.
 */
import { closeIn, hurry, layAir, scraps } from "../sparse.mjs"

const ALL = 264
/** The strokes: nearly even, for one to count them */
const STROKES = [0, 20, 40, 61, 81, 101, 124, 144, 165, 185, 208]
const WAVES = [
  [126, 163],
  [212, 259],
]

export default {
  title: "Eleven",
  after: "Saint-Saëns: Danse macabre",
  about:
    "A harp that strikes midnight on one note, a radio without a station, and a twelfth stroke that one waits for.",
  ...{ bpm: 60, steps: ALL, phrase: 66, hall: 4 },
  stems: {
    dread: ["a harp", "a radio"],
    pulse: ["what is wrong with it", "a heart", "breath"],
    break: ["scraps of a break", "bass", "somebody's dance"],
    chase: ["the fiddler", "bones", "drums"],
    lure: ["a waltz", "glass"],
  },
  layers(kit) {
    const { play, line, roll } = kit
    return {
      "a harp": {
        ...{ level: 0, cut: 60, hall: 0.8 },
        play: () => {
          for (const s of STROKES) {
            play.harp(s, [50, 62], 8, 1, -0.1)
            play.vibraphone(s, 62, 10, 0.25)
            play.horn(s + 0.5, 50, 9, 0.12)
          }
        },
      },
      "a radio": {
        ...{ level: -14, cut: 200, hall: 0.15 },
        play: () => layAir(kit, "radio", ALL),
      },
      "what is wrong with it": {
        ...{ level: -3, cut: 60, hall: 0.9 },
        // Each other stroke has the devil's interval after it, lower down.
        play: () =>
          STROKES.forEach((s, i) => {
            if (i % 2 === 0) return
            play.pizz(s + 7, 44, 4, 1, 0.5)
            play.pizz(s + 10, 38, 4, 0.8, 0.5)
          }),
      },
      "a heart": {
        ...{ level: -4, cut: 26, hall: 0.3 },
        play: () => {
          for (const s of STROKES)
            for (const by of [5, 10, 15]) {
              play.bigDrum(s + by, 0.9)
              play.bigDrum(s + by + 1.2, 0.5)
            }
        },
      },
      breath: {
        ...{ level: -10, cut: 60, hall: 0.9 },
        play: () => {
          for (const s of [30, 92, 174, 224]) {
            play.celli(s, 50, 16, 0.6, -0.4)
            play.celli(s + 4, 51, 12, 0.6, 0.4)
          }
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 35, rough: 2, hall: 0.12 },
        // In three, as one waltzes
        play: () =>
          scraps(
            kit,
            [
              [42, 18],
              [84, 14],
              [126, 36],
              [186, 20],
              [212, 47],
            ],
            ["x.....x..x..", "....x..-..x.", "x.o.x.x.o.x."],
          ),
      },
      bass: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          for (const [s, m, l] of [
            ...[
              [42, 38, 5],
              [48, 38, 3],
              [51, 32, 6],
              [84, 38, 10],
            ],
            ...[
              [126, 38, 9],
              [138, 32, 9],
              [150, 33, 11],
              [186, 38, 9],
            ],
            ...[
              [198, 32, 7],
              [212, 38, 9],
              [224, 32, 9],
              [236, 34, 9],
            ],
            [248, 33, 10],
          ])
            play.bass(s, m, l)
        },
      },
      "somebody's dance": {
        ...{ level: -8, rough: 1.8, hall: 0.4 },
        play: () => {
          for (const o of [42, 126, 212])
            for (const [i, notes] of [
              [57, 62, 65],
              [56, 62, 65],
              [55, 58, 64],
            ].entries())
              for (const by of [2, 4])
                play.accordion(o + i * 6 + by, notes, 1.2)
        },
      },
      "the fiddler": {
        ...{ level: 0, cut: 150, hall: 0.4 },
        // His top string is half a tone too low, which is all it takes.
        play: () => {
          for (const wave of WAVES) {
            hurry(wave, 5, (s, g, gap) => {
              play.solo(s, [69, 75], Math.max(0.6, gap * 0.7), g, -0.2)
            })
            closeIn(play.violins, [wave[0] + 14, wave[1]], [81, 87, 86, 88], 5)
          }
        },
      },
      bones: {
        ...{ level: -4, hall: 0.4 },
        play: () => {
          for (const [from, until] of WAVES)
            for (let i = 0; from + 8 + i / 2 < until; i++)
              play.xylophone(
                ...[from + 8 + i / 2, 86 - [0, 1, 4, 5, 8, 9][i % 6]],
                ...[1, 0.3 + (0.7 * i) / (2 * (until - from)), 0.4],
              )
        },
      },
      drums: {
        ...{ level: -4, cut: 30, hall: 0.5 },
        play: () => {
          for (const [from, until] of WAVES)
            roll("timpani", until, until - from)
        },
      },
      "a waltz": {
        ...{ level: 0, rough: 0.4, hall: 1 },
        // His second tune, slower each time it comes round
        play: () => {
          const WALTZ = [
            ...[
              [0, 86, 3],
              [3, 85, 1],
              [4, 84, 2],
              [6, 82, 3],
            ],
            ...[
              [9, 81, 1],
              [10, 79, 2],
              [12, 81, 6],
            ],
          ]
          for (const [o, by] of [
            [6, 0.8],
            [64, 0.9],
            [166, 1],
            [226, 1.2],
          ])
            line(
              "musicBox",
              o,
              WALTZ.map(([s, m, l]) => [s * by, m, l]),
            )
        },
      },
      glass: {
        ...{ level: -7, hall: 1 },
        play: () => {
          for (const s of [12, 70, 172, 234])
            play.celesta(s, [74, 81, 84], 6, 0.7)
          for (const s of [10, 168]) play.vibraphone(s, [69, 74], 20, 0.5)
        },
      },
    }
  },
}
