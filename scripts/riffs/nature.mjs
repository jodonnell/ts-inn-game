/*
 * How Mahler's First begins, "like a sound of nature": one note so high that it is hardly one,
 * for ever, and now and then something falls by a fourth. Then the children's round that he has
 * a hunter buried to. It is heard outside: see streetMusic.ts.
 */
import { closeIn, hurry, scraps } from "../sparse.mjs"

const ALL = 256
/** When something falls, from which note, and who has it */
const FALLS = [
  [0, 69, "clarinet"],
  [34, 74, "oboe"],
  [58, 69, "horn"],
  [104, 81, "flute"],
  [136, 69, "clarinet"],
  [160, 62, "bassoon"],
  [198, 70, "clarinet"],
]
const WAVES = [
  [110, 135],
  [212, 253],
]
/** Brother Martin, in minor */
const ROUND = [
  ...[
    [0, 62],
    [2, 64],
    [4, 65],
    [6, 62],
    [8, 62],
    [10, 64],
    [12, 65],
    [14, 62],
  ],
  ...[
    [16, 65],
    [18, 67],
    [20, 69],
  ],
]

export default {
  title: "Like a Sound of Nature",
  after: "Mahler: Symphony No. 1, first and third movements",
  about:
    "One note, far too high, that never ends. Now and then something falls. Later a children's round, for a funeral.",
  ...{ bpm: 60, steps: ALL, phrase: 64, hall: 5 },
  stems: {
    dread: ["one high note", "something falls"],
    pulse: ["steps in the leaves", "a heart", "what is below"],
    break: ["scraps of a break", "bass"],
    chase: ["the note comes down", "horns", "drums"],
    lure: ["a round", "the others join"],
  },
  layers(kit) {
    const { play, line, loop, roll } = kit
    return {
      "one high note": {
        ...{ level: -9, cut: 300, hall: 0.5 },
        // Bows overlap, for no end to be heard.
        play: () => {
          for (let s = 0; s < ALL; s += 32) {
            play.violins(s, 93, 40, 0.8)
            play.violins(s + 16, 105, 40, 0.35)
            play.violins(s + 8, 81, 40, 0.3)
          }
        },
      },
      "something falls": {
        ...{ level: 0, cut: 60, hall: 0.9 },
        play: () => {
          FALLS.forEach(([s, m, who], i) => {
            const pan = i % 2 ? 0.5 : -0.4
            play[who](s, m, 3, 1, pan)
            play[who](s + 3.4, m - 5, 9, 0.8, pan)
          })
        },
      },
      "steps in the leaves": {
        ...{ level: -3, cut: 60, hall: 0.8 },
        // They creep up by half tones, as his basses do.
        play: () => {
          for (const o of [16, 76, 146, 174])
            [38, 39, 40, 41, 42, 43].forEach((m, i) =>
              play.pizz(o + i * 2.5, m, 3, 0.6 + 0.08 * i, -0.3),
            )
        },
      },
      "a heart": {
        ...{ level: -5, cut: 26, hall: 0.3 },
        play: () => {
          for (const [s] of FALLS)
            for (const by of [14, 19, 24]) {
              play.bigDrum(s + by, 0.9)
              play.bigDrum(s + by + 1.2, 0.5)
            }
        },
      },
      "what is below": {
        ...{ level: -7, cut: 26, hall: 0.4 },
        play: () => {
          for (const [s, m] of [
            [20, 33],
            [84, 32],
            [150, 33],
            [180, 34],
          ]) {
            play.basses(s, m, 22, 0.8)
            play.sub(s, m, 22, 0.6)
          }
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 35, rough: 1.9, hall: 0.15 },
        play: () =>
          scraps(
            kit,
            [
              [40, 14],
              [72, 26],
              [108, 27],
              [168, 20],
              [212, 41],
            ],
            ["x.....x.x...", "...x.-..-x.-", "x-xx-xx-xx-x"],
            { hat: "ride", every: 4 / 3 },
          ),
      },
      bass: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          for (const [s, m, l] of [
            ...[
              [40, 33, 12],
              [72, 38, 12],
              [88, 37, 9],
              [108, 33, 12],
            ],
            ...[
              [124, 34, 10],
              [168, 38, 16],
              [212, 33, 14],
              [228, 34, 14],
            ],
            [244, 32, 8],
          ])
            play.bass(s, m, l)
        },
      },
      "the note comes down": {
        ...{ level: 0, cut: 100, hall: 0.4 },
        play: () => {
          for (const wave of WAVES) {
            const [from, until] = wave
            const many = 12
            const every = (until - from) / many
            for (let i = 0; i < many; i++)
              play.violins(
                from + i * every,
                [93 - i, 92 - i],
                every * 1.3,
                0.4 + i / 20,
              )
            loop("spiccato", wave, [[0, 57, 0.4]], 0.5, { grow: [0.1, 1] })
          }
        },
      },
      horns: {
        ...{ level: -2, cut: 50, hall: 0.6 },
        play: () => {
          for (const wave of WAVES) {
            closeIn(play.horn, wave, [45, 50, 51, 57, 58], 5, 0.4)
            hurry(wave, 6, (s, g) => play.trumpet(s, [69, 70], 1, g), {
              ...{ faster: 0.85, least: 1 },
            })
          }
        },
      },
      drums: {
        ...{ level: -3, cut: 30, hall: 0.5 },
        play: () => {
          for (const [from, until] of WAVES)
            roll("bigDrum", until, until - from)
        },
      },
      "a round": {
        ...{ level: 0, cut: 80, hall: 0.8 },
        play: () => {
          const round = ROUND.map(([s, m]) => [s, m, s === 20 ? 5 : 1.8])
          line("musicBox", 14, round, 1, { up: 12, pan: -0.3 })
          line("cello", 66, round, 0.8, { up: 0, pan: 0.2 })
          line("musicBox", 172, round, 1, { up: 12, pan: -0.3 })
        },
      },
      "the others join": {
        ...{ level: -5, hall: 1 },
        // Too soon, and then too late
        play: () => {
          const round = ROUND.map(([s, m]) => [s, m, s === 20 ? 5 : 1.8])
          line("celesta", 21, round, 0.8, { up: 24, pan: 0.4 })
          line("choir", 180, round, 0.7, { up: 0, pan: 0.4 })
        },
      },
    }
  },
}
