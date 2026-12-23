/*
 * Makes the calls of small birds:
 *
 *   node scripts/make-birds.mjs
 *
 * It writes assets/sfx/birds.wav, the same every time: a few calls, each silent at
 * both ends. The game plays one at a time, at its own pitch, loudness and moment,
 * so that they don't repeat as a loop would. Where they are must stay as `CALLS`
 * in src/session/outdoors.ts says, which test/ui/outdoors.test.ts checks.
 */
import { RATE, smooth, write } from "./wav.mjs"

/** Each call starts so long after the one before, in seconds. */
const EVERY = 1
const PEAK = 0.5

/**
 * The notes of each call: when it starts and how long it is, in seconds, from how
 * many hertz it goes to how many, how loud it is, and how much it trills.
 */
const CALLS = [
  // Two notes, high and low, as a tit's
  [
    [0, 0.14, 4100, 3950, 0.9],
    [0.19, 0.2, 3150, 3050, 1],
    [0.5, 0.14, 4100, 3950, 0.8],
    [0.69, 0.2, 3150, 3050, 0.9],
  ],
  // A few quick chirps, as a sparrow's
  [
    [0, 0.08, 3300, 4200, 0.9],
    [0.17, 0.08, 3500, 4300, 1],
    [0.36, 0.09, 3200, 4000, 0.8],
  ],
  // One that slides down
  [[0, 0.38, 4300, 2700, 1]],
  // A trill
  [[0, 0.7, 3500, 3700, 1, 0.12]],
  // A warble, as a robin's
  [
    [0, 0.12, 2700, 3400, 0.8],
    [0.14, 0.1, 3800, 3300, 1],
    [0.27, 0.18, 2900, 3000, 0.9, 0.06],
    [0.5, 0.12, 3900, 3000, 0.8],
    [0.65, 0.22, 2600, 2800, 0.7],
  ],
  // A single soft peep
  [[0, 0.13, 3200, 4300, 0.8]],
  // Two that rise
  [
    [0, 0.2, 2600, 3500, 0.9],
    [0.32, 0.26, 2700, 3900, 1],
  ],
  // A low whistle, up and down
  [
    [0, 0.24, 2100, 2500, 0.9],
    [0.27, 0.34, 2500, 2000, 1],
  ],
]
const TRILLS_PER_SECOND = 24

const samples = new Array(Math.round(CALLS.length * EVERY * RATE)).fill(0)
CALLS.forEach((notes, call) => {
  for (const [at, seconds, from, to, size, trill = 0] of notes) {
    const start = Math.round((call * EVERY + at) * RATE)
    let phase = 0
    for (let i = 0; i < seconds * RATE; i += 1) {
      const time = i / RATE
      const wave = Math.sin(2 * Math.PI * TRILLS_PER_SECOND * time)
      const hertz =
        from * (to / from) ** smooth(time / seconds) * (1 + trill * wave)
      phase += (2 * Math.PI * hertz) / RATE
      samples[start + i] +=
        size *
        (Math.sin(phase) + 0.08 * Math.sin(2 * phase)) *
        smooth(time / 0.02) *
        smooth((seconds - time) / Math.min(0.1, seconds / 2)) *
        (trill > 0 ? 0.75 + 0.25 * wave : 1)
    }
  }
})

const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "birds",
  samples.map((each) => (PEAK * each) / most),
)
