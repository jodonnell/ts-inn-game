/*
 * Schubert's Doppelganger: four notes, and somebody who meets himself in the street at night.
 * One key of a piano, and then nothing for so long that one waits for the next. All that comes
 * to it is cut dead again, for the silence to be the worst of it. It is heard outside, in stems
 * as the Erlking is: see streetMusic.ts.
 */
import { hz, SR, TAU } from "../band.mjs"

/** Steps in all: a second has four. */
const ALL = 256
/** The four notes twice, as [step, note, how hard]: never quite when one expects them */
const KEYS = [
  [0, 59, 0.8],
  [26, 58, 0.7],
  [50, 62, 0.8],
  // Later than it should be
  [88, 61, 0.7],
  [136, 59, 0.9],
  [158, 58, 0.75],
  [178, 62, 0.95],
  [198, 61, 0.8],
  // and once more, when it was over.
  [203, 61, 1],
]
/** What is still there when a wave breaks off, as [from, until] */
const WAVES = [
  [100, 134],
  [214, 253],
]

/** One key of a concert grand, with the lid up and nobody else in the hall */
export const strike = (m, seconds, hard) => {
  const f = hz(m)
  const parts = []
  for (let h = 1; h <= 24; h++) {
    const own = f * h * Math.sqrt(1 + 0.0004 * h * h)
    if (own > 9000) break
    const size = Math.abs(Math.sin((Math.PI * h) / 7.3)) / h ** (1.9 - hard)
    parts.push([own, size, (0.16 + 0.13 * h) * (f / 250) ** 0.6])
  }
  let seed = m
  const noise = () => ((seed = (seed * 48271) % 2147483647) / 2 ** 30 - 1) * 0.5
  let thud = 0
  return Float32Array.from({ length: Math.round(seconds * SR) }, (_, i) => {
    const t = i / SR
    let sum = 0
    for (const [own, size, fades] of parts) {
      // It dies away fast, and then hardly any more.
      const loud =
        size * (0.65 * Math.exp(-4 * fades * t) + 0.35 * Math.exp(-fades * t))
      if (loud < 1e-5) continue
      // Three strings that aren't quite the same
      for (const off of [0.9996, 1, 1.0005])
        sum += (loud / 3) * Math.sin(TAU * own * off * t)
    }
    thud += 0.06 * (noise() - thud)
    return (
      (sum + 3 * hard * thud * Math.exp(-t / 0.03)) *
      Math.min(1, t / 0.0015) *
      Math.min(1, (seconds - t) / 0.5)
    )
  })
}

export default {
  title: "Nobody Else in the Street",
  after: "Schubert: Der Doppelgänger",
  about:
    "One key of a piano and a long silence. What joins in is cut off again before one gets used to it.",
  ...{ bpm: 60, steps: ALL, phrase: 64, hall: 5.5 },
  stems: {
    dread: ["one key", "the room"],
    pulse: ["the other one", "a heart", "bows that hold on"],
    break: ["scraps of a break", "bass", "under the floor"],
    chase: ["the key that sticks", "violins", "low bows", "drums"],
    lure: ["a music box", "voices"],
  },
  layers(kit) {
    const { play, beat, loop, sample } = kit
    const made = new Map()
    const key = (s, m, g, { pan = 0, seconds = 10, send = 0.35 } = {}) => {
      const name = `key ${m} ${seconds} ${g > 0.85}`
      if (!made.has(name))
        made.set(name, strike(m, seconds, g > 0.85 ? 1 : 0.6))
      sample(name, s, made.get(name), g, pan, send)
    }
    return {
      "one key": {
        ...{ level: 0, cut: 40, hall: 0.7 },
        play: () => {
          for (const [s, m, g] of KEYS) {
            key(s, m, g, { pan: -0.1 })
            // The second time from deeper down too
            if (s >= 136) key(s, m - 24, 0.6 * g, { pan: 0.1 })
          }
        },
      },
      "the room": {
        ...{ level: -26, hall: 0 },
        play: () => play.crackle(0, ALL),
      },
      "the other one": {
        ...{ level: -3, cut: 90, hall: 1 },
        // The same key, higher and half a tone off, from the other end of the street
        play: () => {
          for (const [s, m, g] of KEYS.slice(0, 8))
            key(s + (s % 4 ? 7 : 9), m + 25, 0.6 * g, { pan: 0.7, seconds: 6 })
        },
      },
      "a heart": {
        ...{ level: -3, cut: 26, hall: 0.3 },
        play: () => {
          // It stops for each note.
          for (const [i, [s]] of KEYS.slice(0, 8).entries()) {
            const until = KEYS[i + 1][0] - 5
            for (let at = s + 10; at < until; at += 5) {
              play.bigDrum(at, 0.9)
              play.bigDrum(at + 1.2, 0.55)
            }
          }
        },
      },
      "bows that hold on": {
        ...{ level: -9, cut: 60, hall: 0.9 },
        play: () => {
          for (const [s, m, steps] of [
            [30, 47, 18],
            [66, 49, 20],
            [140, 47, 16],
            [182, 46, 14],
          ]) {
            play.basses(s, m - 12, steps, 0.8)
            play.celli(s + 2, m, steps - 2, 0.6, -0.4)
            play.celli(s + 5, m + 1, steps - 5, 0.5, 0.4)
          }
        },
      },
      "scraps of a break": {
        ...{ level: 0, cut: 35, rough: 2.2, hall: 0.1 },
        play: () => {
          for (const [s, steps] of [
            [32, 14],
            [64, 22],
            [104, 30],
            [144, 12],
            [164, 12],
            [216, 36],
          ]) {
            beat("oldKick", s, steps, "x.....x...x.....x..x......x.....x.x.")
            beat("oldSnare", s, steps, "....x..-.-..x.......x..-.-..x.-xx.xx")
            beat("oldHat", s, steps, "x.o.x.o-", 0.8)
          }
        },
      },
      bass: {
        ...{ level: -4, cut: 30, hall: 0 },
        play: () => {
          for (const [s, m, steps] of [
            ...[
              [32, 35, 10],
              [64, 34, 9],
              [76, 34, 8],
              [104, 38, 12],
            ],
            ...[
              [120, 37, 12],
              [144, 35, 9],
              [164, 34, 9],
            ],
            ...[
              [216, 38, 12],
              [232, 37, 12],
              [246, 37, 5],
            ],
          ])
            play.bass(s, m, steps)
        },
      },
      "under the floor": {
        ...{ level: -6, cut: 24, hall: 0.4 },
        play: () => {
          for (const [s, m, g] of KEYS.slice(0, 8)) play.sub(s, m - 24, 9, g)
        },
      },
      "the key that sticks": {
        ...{ level: 0, cut: 90, hall: 0.4 },
        play: () => {
          for (const [from, until] of WAVES) {
            let gap = 5
            for (let s = from; s < until; s += gap) {
              const g = 0.35 + (0.65 * (s - from)) / (until - from)
              key(s, 73, g, { pan: 0.2, seconds: 1.4, send: 0.2 })
              if (gap < 2) key(s, 74, g, { pan: -0.3, seconds: 1.4, send: 0.2 })
              gap = Math.max(0.75, gap * 0.86)
            }
          }
        },
      },
      violins: {
        ...{ level: -3, hall: 0.5 },
        play: () => {
          for (const [from, until] of WAVES)
            // They come in one after the other, all as close as they can get.
            [74, 73, 75, 76, 72].forEach((m, i) => {
              const s = from + i * 5
              play.violins(s, m + 12, until - s, 0.5 + 0.12 * i)
            })
        },
      },
      "low bows": {
        ...{ level: -3, cut: 60, hall: 0.25 },
        play: () => {
          for (const wave of WAVES)
            for (const [m, pan] of [
              [47, -0.3],
              [48, 0.3],
            ])
              loop("spiccato", wave, [[0, m, 0.6]], 1, { grow: [0.2, 1], pan })
        },
      },
      drums: {
        ...{ level: -3, cut: 30, hall: 0.5 },
        play: () => {
          for (const [from, until] of WAVES) {
            kit.roll("timpani", until, until - from, 1, 1)
            play.swell(until, until - from)
          }
        },
      },
      "a music box": {
        ...{ level: 0, rough: 0.5, hall: 1 },
        play: () => {
          // The same four notes, as if they were pretty
          for (const o of [14, 74, 148, 226])
            [71, 78, 70, 78, 74, 78, 73].forEach((m, i) =>
              // It is about to run down.
              play.musicBox(o + i * 2 + i ** 2 / 6, m + 12, 2, 1 - i * 0.07),
            )
        },
      },
      voices: {
        ...{ level: -6, hall: 1 },
        play: () => {
          for (const [s, m, steps] of [
            [36, 58, 12],
            [96, 61, 14],
            [168, 58, 9],
            [206, 61, 16],
          ])
            play.choir(s, [m, m + 1, m + 7], steps, 0.8)
        },
      },
    }
  },
}
