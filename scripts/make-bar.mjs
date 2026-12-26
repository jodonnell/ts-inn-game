/*
 * Makes what is heard of the bar: its guests, the tune of its jukebox, a glass that is put
 * down, a drink that is poured and a shaker.
 *
 *   node scripts/make-bar.mjs
 *
 * It writes assets/sfx/murmur.wav, tune.wav, clink.wav, pour.wav and shaker.wav, the same
 * every time. All but the clink play over and over. test/ui/barSounds.test.ts checks them.
 */
import { finished, looped, loudest, put, roomOf, struck } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  write,
} from "./wav.mjs"

const TURN = 2 * Math.PI

/** A few people who talk at once, as heard across a room: syllables without words. */
const murmur = () => {
  const [SECONDS, BLEND] = [10, 1.5]
  const long = new Float64Array(Math.round((SECONDS + BLEND) * RATE))
  // How high each speaks, and how fast
  const people = [
    ...[
      [104, 4.1],
      [128, 4.9],
      [187, 4.4],
      [215, 5.2],
      [118, 3.7],
      [241, 4.7],
    ],
  ]
  people.forEach(([voice, pace], who) => {
    const noise = createNoise(41 + who)
    const chance = () => (noise() + 1) / 2
    let at = chance() * 1.2
    while (at < SECONDS + BLEND - 0.5) {
      const words = 5 + Math.floor(9 * chance())
      for (let i = 0; i < words; i += 1) {
        const takes = (0.75 + 0.5 * chance()) / pace
        const [first, second] = [350 + 380 * chance(), 850 + 900 * chance()]
        // Down towards the end of what they say
        const pitch = voice * (1.12 - (0.22 * i) / words + 0.08 * noise())
        const loud = 0.5 + 0.5 * chance()
        const syllable = samplesOf(takes, (time) => {
          let sum = 0
          for (let k = 1; k * pitch < 2400; k += 1) {
            const hertz = k * pitch
            const near = (middle, wide) =>
              1 / (1 + ((hertz - middle) / wide) ** 2)
            sum +=
              ((near(first, 90) + 0.35 * near(second, 130)) / Math.sqrt(k)) *
              Math.sin(TURN * hertz * time + k * who)
          }
          return (
            loud * sum * smooth(time / 0.05) * smooth((takes - time) / 0.09)
          )
        })
        put(long, at, syllable)
        at += takes * 0.92
      }
      at += 0.4 + 2 * chance()
    }
  })
  const room = roomOf(long, { seconds: 0.7, size: 1.3, dull: 1600 })
  const low = createLowPass()
  const heard = long.map((each, i) => low(0.5 * each + 0.9 * room[i], 1100))
  return loudest(looped(heard, Math.round(SECONDS * RATE)), 0.6)
}

/** Of a note on a piano, by how many half tones it is from the A at 440 hertz. */
const hertzOf = (note) => 440 * 2 ** (note / 12)

/** Eight slow bars with a swing, on a piano that wants tuning, a bass and brushes. */
const tune = () => {
  const BEAT = 60 / 96
  const BARS = 12
  const seconds = BARS * 4 * BEAT
  const out = new Float64Array(Math.round(seconds * RATE))
  /** What rings on after the end goes on at the start. */
  const round = (at, sound, size) => {
    put(out, at % seconds, sound, size)
    const over = (at % seconds) + sound.length / RATE - seconds
    if (over > 0) put(out, 0, sound.slice(-Math.round(over * RATE)), size)
  }
  const swung = (beat) => {
    const [whole, part] = [Math.floor(beat), beat % 1]
    return (whole + (part === 0.5 ? 0.64 : part)) * BEAT
  }
  const key = (note, dies) =>
    samplesOf(5 * dies, (time) => {
      let sum = 0
      for (let k = 1; k <= 6; k += 1) {
        // Two strings that don't quite agree
        const turn = TURN * k * hertzOf(note) * time
        sum +=
          (Math.sin(turn) + 0.8 * Math.sin(1.0028 * turn)) *
          (0.9 / k ** 1.5) *
          Math.exp((-time * (1 + 0.5 * k)) / dies)
      }
      return sum * smooth(time / 0.004)
    })
  const string = (note) =>
    samplesOf(0.75, (time) => {
      const turn = TURN * hertzOf(note) * time
      return (
        (Math.sin(turn) + 0.4 * Math.sin(2 * turn) * Math.exp(-6 * time)) *
        Math.exp(-3.4 * time) *
        smooth(time / 0.008) *
        smooth((0.75 - time) / 0.1)
      )
    })
  // A blues in F, twelve bars of it: the root of each, from the A at 440
  const roots = [-4, 1, -4, -4, 1, 1, -4, 5, -2, 3, -4, 3]
  roots.forEach((root, bar) => {
    const low = root - 24 + (root > 2 ? -12 : 0)
    const next = roots[(bar + 1) % BARS]
    const to = next - 24 + (next > 2 ? -12 : 0)
    // The bass walks: up its chord, and by a half tone to the next.
    const walk = [low, low + 4, low + 7, to + (to > low ? -1 : 1)]
    walk.forEach((note, beat) =>
      round(swung(4 * bar + beat), string(note), 0.62),
    )
    // The left hand after the first beat, and before the third
    for (const beat of [1.5, 3]) {
      const chord = [root - 8, root - 2, root + 2 - (root > 2 ? 12 : 0)]
      for (const note of chord)
        round(swung(4 * bar + beat), key(note, 0.28), 0.11)
    }
  })
  // The right hand: [beat, note, how long it rings]
  const melody = [
    ...[
      [0, 3, 0.5],
      [0.5, 6, 0.3],
      [1, 8, 0.8],
      [2.5, 6, 0.3],
      [3, 3, 0.6],
    ],
    ...[
      [5, 1, 0.4],
      [5.5, 3, 0.3],
      [6, 6, 0.9],
    ],
    ...[
      [8.5, 3, 0.3],
      [9, 6, 0.3],
      [9.5, 7, 0.2],
      [10, 8, 1],
      [12.5, 11, 0.7],
    ],
    ...[
      [14, 8, 0.6],
      [16, 6, 0.5],
      [16.5, 8, 0.3],
      [17, 6, 0.3],
      [17.5, 4, 0.3],
    ],
    ...[
      [18, 1, 0.9],
      [21, 1, 0.3],
      [21.5, 3, 0.3],
      [22, 4, 0.8],
    ],
    ...[
      [24, 3, 0.5],
      [24.5, 0, 0.3],
      [25, -1, 0.9],
      [28.5, 2, 0.4],
      [29, 5, 0.4],
    ],
    ...[
      [29.5, 9, 0.4],
      [30, 11, 1],
      [32, 10, 0.5],
      [32.5, 8, 0.3],
      [33, 5, 0.8],
    ],
    ...[
      [36, 7, 0.5],
      [36.5, 5, 0.3],
      [37, 3, 0.3],
      [37.5, 1, 0.3],
      [38, -2, 0.8],
    ],
    ...[
      [40, 3, 0.5],
      [41, 0, 0.4],
      [41.5, -1, 0.3],
      [42, -4, 1.2],
    ],
  ]
  for (const [beat, note, dies] of melody)
    round(swung(beat), key(note, 0.3 + 0.5 * dies), 0.3)
  // Brushes, on the second and the fourth above all
  const noise = createNoise(77)
  const [soft, under] = [createLowPass(), createLowPass()]
  for (let beat = 0; beat < 4 * BARS; beat += 0.5) {
    const isOn = beat % 1 === 0
    const size = beat % 2 === 1 ? 0.2 : isOn ? 0.09 : 0.06
    const brush = samplesOf(0.16, (time) => {
      const each = soft(noise(), 4200)
      return (
        (each - under(each, 1500)) *
        smooth(time / 0.015) *
        Math.exp(-time / 0.045) *
        smooth((0.16 - time) / 0.04)
      )
    })
    round(swung(beat), brush, size)
  }
  // Out of an old box, across a room
  const room = roomOf(out, { seconds: 0.6, dull: 2200, round: true })
  const [low, bass] = [createLowPass(), createLowPass()]
  const dull = (each) => {
    const kept = low(each, 2900)
    return kept - 0.8 * bass(kept, 110)
  }
  const mixed = out.map((each, i) => each + 0.35 * room[i])
  mixed.slice(-RATE).forEach(dull)
  return loudest(mixed.map(dull), 0.7)
}

/** A glass on a wooden top. */
const clink = () => {
  const out = new Float64Array(Math.round(0.6 * RATE))
  const glass = [
    [2380, 0.07, 1],
    [3920, 0.05, 0.6],
    [5870, 0.03, 0.35],
  ]
  put(
    out,
    0.002,
    struck(
      [
        [190, 0.03, 1],
        [330, 0.02, 0.6],
      ],
      0.002,
      5,
    ),
    0.6,
  )
  put(out, 0.002, struck(glass, 0.001, 6), 0.5)
  return finished(out, 0.6)
}

/** What runs into a glass: noise, and bubbles that come and go. */
const pour = () => {
  const [SECONDS, BLEND] = [2.4, 0.4]
  const noise = createNoise(19)
  const chance = () => (noise() + 1) / 2
  const [one, two, under] = [0, 1, 2].map(createLowPass)
  const long = samplesOf(SECONDS + BLEND, (time) => {
    const each = two(one(noise(), 2100), 2600)
    const runs = 1 + 0.25 * Math.sin(TURN * 3.1 * time)
    return (each - under(each, 420)) * runs
  })
  for (let i = 0; i < 90; i += 1) {
    const [hertz, loud] = [480 * 2.2 ** chance(), 0.05 + 0.1 * chance()]
    const bubble = samplesOf(0.05, (time) => {
      const slides = 1 + 5 * time
      return (
        Math.sin(TURN * hertz * slides * time) *
        smooth(time / 0.005) *
        smooth((0.05 - time) / 0.035)
      )
    })
    put(long, chance() * (SECONDS + BLEND - 0.06), bubble, loud)
  }
  return loudest(looped(long, Math.round(SECONDS * RATE)), 0.5)
}

/** Ice in steel, to and fro, as often as one is seen to shake it: see barPoses.ts. */
const shaker = () => {
  const PER_SECOND = 4.2
  const strokes = 8
  const out = new Float64Array(Math.round((strokes / 2 / PER_SECOND) * RATE))
  const noise = createNoise(31)
  for (let i = 0; i < strokes; i += 1) {
    const at = i / 2 / PER_SECOND + 0.02
    for (let j = 0; j < 4; j += 1) {
      const ice = [
        [1500 + 500 * noise(), 0.014, 1],
        [2900 + 900 * noise(), 0.01, 0.7],
        [640, 0.012, 0.6],
      ]
      const late = 0.012 * j + 0.004 * (1 + noise())
      put(out, at + late, struck(ice, 0.002, 50 + 4 * i + j), 1 - 0.18 * j)
    }
  }
  return finished(out, 0.5)
}

write("murmur", murmur())
write("tune", tune())
write("clink", clink())
write("pour", pour())
write("shaker", shaker())
