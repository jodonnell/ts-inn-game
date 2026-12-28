/*
 * Schubert's Erlking, at half its speed and over a slow break: a father rides through the
 * night with what he can't lose in his arms, and something in the dark talks sweetly to it.
 * It is what is heard outside, in stems that go round together: see streetMusic.ts.
 */
import { bassOf, chordIn, chords, playBreak, tune } from "../orchestra.mjs"

/** Steps in a round of eight bars */
const P = 128
/** He rides, */
const RIDES = chords(
  "Gm:32 Cm/G:16 Gm:16 | Eb/G:16 Am7b5/G:16 D7b9/F#:16 D7:16",
  P,
)
/** and the child cries out, each time a tone higher. */
const CRIES = chords(
  "G7b9/F:16 Cm/Eb:16 A7b9/E:16 Dm:16 | Eb:16 Cm:16 D7b9/F#:16 D7b9:16",
  P,
)
const BOTH = [...RIDES, ...CRIES.map((each) => ({ ...each, at: each.at + P }))]

/** What gallops under it all: two rushed triplets up the scale of a chord, and three steps down again */
const gallopOver = ({ tones: [root, third, fifth], tones }) => {
  const [three, five] = [third, fifth].map((tone) => (tone - root + 12) % 12)
  const isDark = tones.length === 5 || five === 6
  const six = three === 4 && !isDark ? 9 : 8
  const up = [0, isDark ? 1 : 2, three, 5, five, six]
  const from = 38 + ((root - 38 + 120) % 12)
  return [
    ...up.map((by, i) => [(i * 4) / 3, from + by, 4 / 3]),
    ...[five, three, 0].map((by, i) => [8 + (i * 8) / 3, from + by, 7 / 3]),
  ]
}
/** "My father, my father": it leans on a half tone that hurts, and falls off it. */
const FATHER = tune(
  `Ab5:6 Ab5:2 G5:8 | G5:4 F5:4 Eb5:8 | Bb5:6 Bb5:2 A5:8 | A5:4 G5:4 F5:8
   Bb5:12 G5:4 | C6:12 G5:4 | Eb6:6 Eb6:2 D6:8 | Eb6:4 D6:4 C6:4 F#5:4`,
  P,
)
/** "You dear child, come, go with me": far too pretty for where it is */
const COME = tune(
  `r:4 Bb5:4 D6:6 Bb5:2 | r:4 G5:4 Bb5:6 A5:2 | r:4 G5:4 Eb6:6 C6:2 | Bb5:4 A5:4 G5:8
   r:4 G5:4 Bb5:6 G5:2 | r:4 A5:4 C6:6 Eb6:2 | D6:8 C6:4 A5:4 | F#5:12 r:4`,
  P,
)
/** A drummer who holds back, */
const HOLDS = [
  ["x.........x.....", "........x......."],
  ["x..x......x.....", "........x.....-."],
  ["x.........x..x..", "........x......."],
  ["x..x..x.........", "........x..-..o."],
]
const ALL = [0, 1]

export default {
  title: "Something in the Dark",
  after: "Schubert: Erlkönig",
  about:
    "A ride through the night at half speed: a heartbeat, a dusty break and strings that chase, layer by layer.",
  ...{ bpm: 76, steps: 2 * P, phrase: P / 2, hall: 3.4 },
  /** Which layers go into each file. All of them are as long, and in step. */
  stems: {
    dread: ["the floor", "bows on low strings", "a heart", "the needle", "far"],
    hooves: ["hooves", "a deep bass", "a clock"],
    break: ["the break", "bass", "piano off the record"],
    chase: ["the hand that hammers", "my father", "second drummer", "drums"],
    lure: ["come with me", "voices", "a glass harp"],
  },
  layers(kit) {
    const { play, line, pad, low, beat, chop } = kit
    const on = (rounds, f) => rounds.forEach((i) => f(i * P, i))
    return {
      "the floor": {
        ...{ level: 0, cut: 24, hall: 0.3 },
        play: () => {
          // One note that doesn't go away until the child cries
          for (let s = 0; s < P; s += 32) {
            play.sub(s, 31, 32, 0.8)
            play.growl(s, 31, 32, 0.35)
          }
          for (const { at, steps, ...chord } of CRIES) {
            play.sub(P + at, bassOf(chord), steps, 0.8)
            play.growl(P + at, bassOf(chord), steps, 0.35)
          }
        },
      },
      "bows on low strings": {
        ...{ level: -5, cut: 45, hall: 0.9 },
        play: () => {
          pad("basses", 0, BOTH, { low: 38, count: 1 })
          for (const [s, m] of [
            [40, 55],
            [104, 54],
            [168, 57],
            [232, 54],
          ]) {
            play.celli(s, m, 20, 0.7, -0.4)
            play.violas(s + 4, m + 1, 16, 0.5, 0.4)
          }
        },
      },
      "a heart": {
        ...{ level: -4, cut: 26, hall: 0.25 },
        play: () => beat("bigDrum", 0, 2 * P, "x..o............"),
      },
      "the needle": {
        ...{ level: -20, hall: 0 },
        play: () => on(ALL, (o) => play.crackle(o, P)),
      },
      far: {
        ...{ level: -12, rough: 0.8, hall: 1 },
        play: () => {
          for (const [s, m] of [
            [28, 79],
            [92, 78],
            [156, 81],
            [220, 78],
          ])
            line("piano", s, [
              [0, m, 3],
              [3, m + 1, 6],
            ])
        },
      },
      hooves: {
        ...{ level: 0, cut: 50, hall: 0.35 },
        play: () => {
          for (let bar = 0; bar < 16; bar++) {
            // Every other time it is further off
            const g = bar % 2 ? 0.6 : 1
            const o = bar * 16
            for (const [s, m, l] of gallopOver(chordIn(BOTH, o))) {
              // and now and then it stumbles.
              if (bar % 4 === 3 && s < 8) continue
              play.celliShort(o + s, m, l, g)
              play.pizz(o + s, m - 12, 0.7 * g, -0.1)
            }
          }
        },
      },
      "a deep bass": {
        ...{ level: -8, cut: 26, hall: 0 },
        play: () =>
          low("sub", 0, BOTH, [
            [0, 1, 7, 0.8],
            [10, 1, 5, 0.5],
          ]),
      },
      "a clock": {
        ...{ level: -13, hall: 0.6 },
        play: () => {
          beat("woodblock", 0, 2 * P, "x.......-.......")
          beat("lowBlock", 0, 2 * P, "....o.......-...")
        },
      },
      "the break": {
        ...{ level: 0, cut: 35, rough: 1.8, hall: 0.18 },
        play: () => {
          playBreak(kit, 0, 8, { pattern: HOLDS, rushes: false })
          playBreak(kit, P, 8, { cymbal: "ride" })
        },
      },
      bass: {
        ...{ level: -3, cut: 30, hall: 0 },
        play: () =>
          low("bass", 0, BOTH, [
            [0, 1, 5],
            [6, 1, 1, 0.6],
            [10, 1, 3, 0.9],
            [14, "<", 2, 0.6],
          ]),
      },
      "piano off the record": {
        ...{ level: -5, rough: 1.4, hall: 0.4 },
        play: () =>
          chop("piano", 0, BOTH, "x.....o.........", {
            ...{ low: 50, count: 3, long: 5 },
          }),
      },
      "the hand that hammers": {
        ...{ level: 0, cut: 90, hall: 0.3 },
        play: () => {
          for (const chord of BOTH) {
            const top = chord.tones.includes(7) ? 67 : 69
            for (let i = 0; i < (chord.steps * 3) / 2; i++) {
              const g = i % 6 === 0 ? 1 : i % 3 === 0 ? 0.75 : 0.5
              const s = chord.at + (i * 2) / 3
              play.spiccato(s, top, 0.6, g, -0.25)
              play.spiccato(s, top - 12, 0.6, g, 0.25)
            }
          }
        },
      },
      "my father": {
        ...{ level: -1, hall: 0.8 },
        play: () => {
          line("violins", P, FATHER)
          line("solo", P, FATHER, 0.8, { pan: 0.2 })
          // Before that they only hold their breath.
          pad("violins", 0, RIDES, { low: 74, count: 2, g: 0.6 })
        },
      },
      "second drummer": {
        ...{ level: -7, rough: 2.2, hall: 0.3 },
        play: () => beat("highSnare", 0, 2 * P, "...-..o....-.oo-"),
      },
      drums: {
        ...{ level: -3, cut: 30, hall: 0.6 },
        play: () => {
          beat("timpani", 0, 2 * P, "x.......o.....oo")
          for (const o of [P, 2 * P]) {
            kit.roll("bigDrum", o, 16, 0.9)
            play.swell(o, 32)
          }
        },
      },
      "come with me": {
        ...{ level: 0, rough: 0.5, hall: 1 },
        play: () => {
          line("musicBox", 0, COME, 1, { pan: -0.3 })
          line("celesta", 0, COME, 0.5, { up: 12, pan: 0.4 })
          // The second time it has to wait until the child has cried.
          line("musicBox", P, FATHER, 0.6, { up: 12, pan: 0.3 })
        },
      },
      voices: {
        ...{ level: -3, hall: 1 },
        play: () => pad("choir", 0, BOTH, { low: 58, count: 3 }),
      },
      "a glass harp": {
        ...{ level: -9, hall: 1 },
        play: () => pad("vibraphone", 0, BOTH, { low: 70, count: 2, g: 0.7 }),
      },
    }
  },
}
