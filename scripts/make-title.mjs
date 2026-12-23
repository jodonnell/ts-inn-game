/*
 * Makes the three blows of the whole orchestra that the words of the title come with:
 *
 *   node scripts/make-title.mjs
 *
 * It writes three files, the same every time, at the rate of the music, for the cymbals:
 *
 * - assets/sfx/title-1.wav, INN: E minor, at 0, over after 1.5 s
 * - assets/sfx/title-2.wav, FUCKING: B7, which wants to go home, at 0, over after 1.6 s
 * - assets/sfx/title-3.wav, SANE: drums roll from 0, and at 1.35 comes the biggest,
 *   E minor again and from the lowest to the highest. It rings until 5 s.
 *
 * They follow the music of scripts/make-mountain-king.mjs, which is in E minor. The first
 * two are cut off, so that there can be real silence before the next.
 */
import { hz, SR, TAU, writeMono } from "./band.mjs"
import { lineOf } from "./throat.mjs"
import { ended, loudest, pressed, roomOf } from "./things.mjs"
import { createNoise, smooth } from "./wav.mjs"

/** Each louder than the one before */
const PEAKS = [0.76, 0.83, 0.9]
const BLOCK = 64

const lowPass = () => {
  let kept = 0
  return (x, hertz) =>
    (kept += (x - kept) * (1 - Math.exp((-TAU * hertz) / SR)))
}
/** Goes up in `rise` seconds, and then dies away. */
const blow = (time, rise, fall) =>
  time < 0
    ? 0
    : smooth(time / rise) * Math.exp(-Math.max(0, time - rise) / fall)

/**
 * One player who holds a note. `bright` is the hertz above which there is little left,
 * and `loud` how loud it is, both over time. `slope` is how much softer each harmonic is.
 */
const player = (
  out,
  at,
  seconds,
  { hertz, bright, loud, slope, sway, seed },
) => {
  const noise = createNoise(seed)
  const [late, off, phase] = [
    0.012 * Math.abs(noise()),
    noise(),
    noise() * Math.PI,
  ]
  const start = Math.round((at + late) * SR)
  const count = Math.min(out.length - start, Math.round(seconds * SR))
  let turns = 0.5 + 0.5 * noise()
  let sizes = []
  for (let i = 0; i < count; i += 1) {
    const time = i / SR
    if (i % BLOCK === 0) {
      const above = bright(time)
      const many = Math.min(60, Math.floor(15000 / hertz))
      sizes = Array.from(
        { length: many },
        (_, k) => Math.exp((-k * hertz) / above) / (k + 1) ** slope,
      )
    }
    const wavers =
      1 +
      0.0035 * off +
      sway * smooth(time / 0.25) * Math.sin(TAU * 5.6 * time + phase)
    turns += (hertz * wavers) / SR
    const turn = TAU * (turns % 1)
    const twice = 2 * Math.cos(turn)
    let [last, sine, sum] = [0, Math.sin(turn), 0]
    for (const size of sizes) {
      sum += size * sine
      ;[last, sine] = [sine, twice * sine - last]
    }
    out[start + i] += sum * loud(time)
  }
}

/** Trombones, tubas and horns: they blare as they come in, and then hold back. */
const brass = (out, at, held, notes, size) =>
  notes.forEach((note, i) => {
    for (const each of [0, 1])
      player(out, at, held + 0.25, {
        ...{
          hertz: hz(note),
          slope: 0.45,
          sway: 0.001,
          seed: 100 * note + each,
        },
        bright: (time) =>
          (700 + 3300 * size * (0.4 + 0.6 * Math.exp(-time / 0.22))) *
          smooth((time + 0.012) / 0.05),
        loud: (time) =>
          (i === 0 ? 1.2 : 1) *
          smooth(time / 0.022) *
          (0.6 + 0.4 * Math.exp(-time / 0.18)) *
          smooth((held + 0.2 - time) / 0.2),
      })
  })

/** Violins to basses: many of them, none quite in tune, who dig in with their bows. */
const strings = (out, at, held, notes, size) =>
  notes.forEach((note) => {
    for (const each of [0, 1, 2, 3])
      player(out, at, held + 0.25, {
        ...{
          hertz: hz(note),
          slope: 0.95,
          sway: 0.0045,
          seed: 100 * note + 50 + each,
        },
        bright: (time) => 2600 + 4500 * size * Math.exp(-time / 0.12),
        loud: (time) =>
          smooth(time / 0.018) *
          (0.55 + 0.6 * Math.exp(-time / 0.1)) *
          smooth((held + 0.16 - time) / 0.16),
      })
  })

/** How the skin of a kettledrum rings: times its pitch, how loud, and for how long */
const SKIN = [
  [1, 1, 0.75],
  [1.504, 0.8, 0.6],
  [1.99, 0.5, 0.45],
  [2.44, 0.3, 0.32],
  [2.89, 0.2, 0.22],
  [0.83, 0.5, 0.12],
  [3.6, 0.2, 0.08],
]
const kettledrum = (out, at, note, size, seed, rings = 1) => {
  const noise = createNoise(seed)
  const soft = lowPass()
  const start = Math.round(at * SR)
  const pitch = hz(note) * (1 + 0.002 * noise())
  for (let i = 0; i < 2.2 * rings * SR && start + i < out.length; i += 1) {
    const time = i / SR
    // Struck hard, it is a little too high at first.
    const turns = pitch * (time + 0.0011 * (1 - Math.exp(-time / 0.03)))
    const skin = SKIN.reduce(
      (sum, [times, loud, dies]) =>
        sum +
        loud * Math.sin(TAU * times * turns) * Math.exp(-time / dies / rings),
      0,
    )
    const stick = 5 * soft(noise(), 900) * Math.exp(-time / 0.012)
    out[start + i] += size * (skin + stick) * smooth(time / 0.0015)
  }
}
const bassDrum = (out, at, size, seed) => {
  const noise = createNoise(seed)
  const [one, two] = [lowPass(), lowPass()]
  const start = Math.round(at * SR)
  for (let i = 0; i < 2 * SR && start + i < out.length; i += 1) {
    const time = i / SR
    const boom = Math.sin(
      TAU * (48 * time + 1.6 * (1 - Math.exp(-time / 0.04))),
    )
    const thud = two(one(noise(), 260), 400)
    out[start + i] +=
      size *
      (boom * Math.exp(-time / 0.42) + 9 * thud * Math.exp(-time / 0.07)) *
      smooth(time / 0.002)
  }
}

/** A pair of cymbals: hertz from and to, how loud, how it comes and how long it rings */
const BRASS = [
  [250, 900, 0.5, 0.002, 0.35],
  [900, 2600, 0.7, 0.003, 0.8],
  [2600, 6000, 1, 0.004, 1],
  [6000, 16000, 1.15, 0.001, 0.55],
]
const cymbals = (out, at, size, rings, seed) => {
  const noise = createNoise(seed)
  const start = Math.round(at * SR)
  // Many parts, none in tune with another, that beat against each other
  const parts = Array.from({ length: 90 }, () => {
    const hertz = 320 * 30 ** ((noise() + 1) / 2)
    return [
      (TAU * hertz) / SR,
      0.25 + 0.75 * Math.abs(noise()),
      noise() * 3,
      (1.1 * rings) / (1 + hertz / 5000),
    ]
  })
  const bands = BRASS.map(() => [lowPass(), lowPass(), lowPass(), lowPass()])
  for (let i = 0; i < 4 * rings * SR && start + i < out.length; i += 1) {
    const time = i / SR
    const white = noise()
    let sum = BRASS.reduce((total, [from, to, loud, rise, dies], k) => {
      const [a, b, c, d] = bands[k]
      const under = b(a(white, to), to)
      const low = c(under, from)
      return (
        total +
        loud *
          (under - low - d(under - low, from)) *
          blow(time, rise, dies * rings)
      )
    }, 0)
    for (const [turn, loud, phase, dies] of parts)
      sum += 0.03 * loud * Math.sin(turn * i + phase) * Math.exp(-time / dies)
    out[start + i] += size * sum * smooth(time / 0.0008)
  }
}

/** Side drum: skin and the rattle of its wires */
const sideDrum = (out, at, size, seed) => {
  const noise = createNoise(seed)
  const [wires, under] = [lowPass(), lowPass()]
  const start = Math.round(at * SR)
  for (let i = 0; i < 0.16 * SR && start + i < out.length; i += 1) {
    const time = i / SR
    const hiss = wires(noise(), 7500)
    const skin = Math.sin(
      TAU * (187 * time + 0.9 * (1 - Math.exp(-time / 0.01))),
    )
    out[start + i] +=
      size *
      ((hiss - under(hiss, 900)) * Math.exp(-time / 0.045) +
        0.6 * skin * Math.exp(-time / 0.03)) *
      smooth(time / 0.001)
  }
}

/** How loud each group is, once each is as loud as the others */
const MIX = { drums: 0.8, brass: 0.7, strings: 0.45, cymbals: 0.62, roll: 0.5 }

/** All of it: what each group plays into, put together in a hall */
const together = (seconds, play, { peak, hall, wet, drive, fall }) => {
  const groups = Object.fromEntries(
    Object.keys(MIX).map((name) => [
      name,
      new Float64Array(Math.round(seconds * SR)),
    ]),
  )
  play(groups)
  const dry = new Float64Array(Math.round(seconds * SR))
  for (const [name, size] of Object.entries(MIX))
    if (groups[name].some((each) => each !== 0))
      loudest(groups[name], size).forEach((each, i) => void (dry[i] += each))
  const back = roomOf(dry, { seconds: hall, size: 1.9, dull: 4200, rate: SR })
  const all = pressed(
    dry.map((each, i) => each + wet * back[i]),
    drive,
  )
  // Those in band.mjs count seconds as 44100 samples; `ended` counts in the game's 22050.
  return loudest(ended(all, 0.001, 2 * fall), peak / (32000 / 32767))
}

const hit =
  ({ at, held, size, rings, low, middle, high, drums }) =>
  (groups) => {
    drums.forEach((note, i) =>
      kettledrum(groups.drums, at, note, 1, 10 + i, rings),
    )
    bassDrum(groups.drums, at, 0.9 * size, 20)
    brass(groups.brass, at, held, low, size)
    brass(groups.brass, at, held, middle, 1.25 * size)
    strings(groups.strings, at, held, high, size)
    cymbals(groups.cymbals, at, size, rings, 30)
  }

const first = hit({
  ...{ at: 0, held: 0.36, size: 0.85, rings: 0.4 },
  ...{
    low: [28, 40, 47],
    middle: [52, 55],
    high: [40, 52, 59, 64, 67, 71, 76],
  },
  drums: [40, 47],
})
const second = hit({
  ...{ at: 0, held: 0.42, size: 0.95, rings: 0.42 },
  ...{
    low: [35, 42, 47],
    middle: [51, 57, 59],
    high: [35, 47, 63, 66, 69, 71, 75, 78],
  },
  drums: [35, 47],
})
const HOME = 1.35
const last = hit({
  ...{ at: HOME, held: 1.7, size: 1.1, rings: 1.25 },
  ...{ low: [28, 40, 47, 52], middle: [55, 59, 64, 67, 71] },
  high: [28, 40, 52, 64, 67, 71, 76, 79, 83, 88],
  drums: [40, 47, 28],
})
/** Drums roll on the B that leads home, softly at first; then a breath, and the blow. */
const roll = (groups) => {
  const louder = lineOf([
    [0, 0.08],
    [0.5, 0.22],
    [1, 0.5],
    [HOME, 0.75],
  ])
  const noise = createNoise(77)
  for (let time = 0.01, i = 0; time < HOME - 0.06; i += 1) {
    const size = louder(time) * (0.85 + 0.15 * noise())
    kettledrum(groups.roll, time, 35 + 12 * (i % 2), 0.5 * size, 200 + i, 0.35)
    sideDrum(groups.roll, time, 1.5 * size, 400 + i)
    time += 0.052 * (1 + 0.08 * noise())
  }
}

const folder = new URL("../assets/sfx/", import.meta.url)
const save = (name, samples) =>
  writeMono(new URL(`${name}.wav`, folder), samples, SR)
save(
  "title-1",
  together(1.5, first, {
    peak: PEAKS[0],
    hall: 0.9,
    wet: 0.5,
    drive: 1.4,
    fall: 0.5,
  }),
)
save(
  "title-2",
  together(1.6, second, {
    peak: PEAKS[1],
    hall: 0.95,
    wet: 0.5,
    drive: 1.5,
    fall: 0.5,
  }),
)
save(
  "title-3",
  together(
    5,
    (groups) => {
      roll(groups)
      last(groups)
    },
    { peak: PEAKS[2], hall: 2.4, wet: 0.6, drive: 1.7, fall: 1.4 },
  ),
)
