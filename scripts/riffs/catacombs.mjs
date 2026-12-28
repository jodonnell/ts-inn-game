/*
 * Mussorgsky's Catacombs: a wall of brass, and then only how large the dark is that it went
 * into. It is heard outside: see streetMusic.ts.
 */
import { closeIn, hurry, layAir, scraps } from "../sparse.mjs"

const ALL = 256
/** [when, for how long, the notes, how loud]: each loud one has an answer that may be an echo. */
const WALLS = [
  [0, 11, [35, 47, 59], 1],
  [22, 9, [43, 55, 59], 0.35],
  [62, 12, [42, 54, 58, 64], 1],
  [84, 8, [40, 52, 55], 0.3],
  [128, 11, [36, 48, 54, 57], 1],
  [146, 8, [35, 47, 54], 0.35],
  [184, 14, [34, 46, 52, 55, 61], 1],
]
const WAVES = [
  [96, 127],
  [214, 254],
]

export default {
  title: "How Large the Dark Is",
  after: "Mussorgsky: Catacombs, from Pictures at an Exhibition",
  about:
    "A wall of brass, then the size of the place it was played in. Something answers that is no echo.",
  ...{ bpm: 60, steps: ALL, phrase: 64, hall: 7 },
  stems: {
    dread: ["brass", "a tunnel"],
    pulse: ["not an echo", "far drums", "under it"],
    break: ["scraps of a break", "bass"],
    chase: ["it comes closer", "a wall that moves", "bows"],
    lure: ["those who stroll", "a held light"],
  },
  layers(kit) {
    const { play, line, loop, roll } = kit
    return {
      brass: {
        ...{ level: 0, cut: 35, hall: 0.9 },
        play: () => {
          for (const [s, l, notes, g] of WALLS) {
            play.horn(s, notes.slice(1), l, g)
            play.tuba(s, notes[0], l, 0.8 * g)
            if (g === 1) play.brass(s, notes.slice(1), l, 0.5)
          }
        },
      },
      "a tunnel": {
        ...{ level: -11, cut: 30, hall: 0.4 },
        play: () => layAir(kit, "tunnel", ALL),
      },
      "not an echo": {
        ...{ level: -2, cut: 80, hall: 1 },
        // Too late for one, and it has another note in it
        play: () => {
          for (const [s, , notes] of WALLS.filter(([, , , g]) => g === 1))
            play.bassoon(s + 36, [notes[1] + 1, notes[1] + 7], 9, 0.8)
        },
      },
      "far drums": {
        ...{ level: -4, cut: 26, hall: 0.9 },
        play: () => {
          for (const s of [
            16, 34, 40, 76, 100, 106, 142, 166, 172, 202, 208, 214,
          ])
            play.timpani(s, s % 4 ? 0.6 : 0.9)
        },
      },
      "under it": {
        ...{ level: -7, cut: 24, hall: 0.3 },
        play: () => {
          for (const [s, l, notes] of WALLS) play.sub(s, notes[0], l + 6, 0.8)
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 30, rough: 2.4, hall: 0.35 },
        // Half as fast as any drummer would like
        play: () =>
          scraps(
            kit,
            [
              [36, 24],
              [92, 34],
              [156, 26],
              [212, 42],
            ],
            ["x......o..x.....", "........x......-", "x...o...x...o..."],
          ),
      },
      bass: {
        ...{ level: -3, cut: 28, hall: 0 },
        play: () => {
          for (const [s, m, l] of [
            ...[
              [36, 35, 14],
              [52, 34, 7],
              [92, 40, 14],
              [108, 36, 14],
            ],
            ...[
              [156, 35, 14],
              [172, 34, 9],
              [212, 34, 14],
              [228, 33, 14],
            ],
            [244, 42, 8],
          ])
            play.bass(s, m, l)
        },
      },
      "it comes closer": {
        ...{ level: 0, cut: 28, hall: 0.4 },
        play: () => {
          for (const wave of WAVES)
            hurry(wave, 7, (s, g) => play.bigDrum(s, g), {
              ...{ faster: 0.87, least: 1 },
            })
          for (const [from, until] of WAVES)
            roll("timpani", until, (until - from) / 2)
        },
      },
      "a wall that moves": {
        ...{ level: -1, cut: 50, hall: 0.7 },
        play: () => {
          for (const wave of WAVES) {
            closeIn(play.horn, wave, [47, 53, 54, 59, 60], 6, 0.4)
            closeIn(play.trumpet, [wave[0] + 16, wave[1]], [65, 66, 71], 4, 0.4)
          }
        },
      },
      bows: {
        ...{ level: -4, cut: 80, hall: 0.3 },
        play: () => {
          for (const wave of WAVES)
            for (const [m, pan] of [
              [59, -0.4],
              [60, 0.4],
            ])
              loop("spiccato", wave, [[0, m, 0.4]], 0.5, {
                grow: [0.1, 1],
                pan,
              })
        },
      },
      "those who stroll": {
        ...{ level: 0, hall: 1 },
        // His Promenade, by somebody who has been down here for long
        play: () => {
          const STROLL = [
            ...[
              [0, 73, 3],
              [3, 71, 3],
              [6, 76, 3],
              [9, 78, 1.5],
            ],
            ...[
              [10.5, 83, 1.5],
              [12, 79, 3],
              [15, 78, 6],
            ],
          ]
          for (const o of [20, 72, 144, 196])
            line("oboe", o, STROLL, 0.8, { pan: -0.3 })
        },
      },
      "a held light": {
        ...{ level: -7, hall: 0.8 },
        play: () => {
          for (const [s, l] of [
            [14, 30],
            [66, 30],
            [138, 30],
            [190, 30],
          ])
            for (const m of [78, 90]) play.violins(s, m, l, 0.7)
        },
      },
    }
  },
}
