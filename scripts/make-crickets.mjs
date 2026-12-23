/*
 * Makes crickets on a dry night, some near and some far:
 *
 *   node scripts/make-crickets.mjs
 *
 * It writes assets/sfx/crickets.wav, the same every time, which plays over and
 * over: each cricket chirps a whole number of times in it, so its end goes on into
 * its start. test/ui/outdoors.test.ts checks it.
 */
import { createNoise, RATE, smooth, write } from "./wav.mjs"

const SECONDS = 8
const PEAK = 0.35
const LENGTH = SECONDS * RATE

/**
 * Each one's hertz, how many times it chirps, of how many pulses, and how loud it
 * is. They drift against each other, as no two chirp as often.
 */
const CRICKETS = [
  [3350, 13, 3, 1],
  [3610, 11, 4, 0.7],
  [3130, 17, 3, 0.5],
  [3820, 19, 2, 0.35],
  [3480, 9, 5, 0.45],
]
/** From one pulse of a chirp to the next, and how long each is. */
const PULSE = { every: 0.034, seconds: 0.024 }
/** How much earlier or later a chirp may come, and how much softer it may be. */
const UNEVEN = { seconds: 0.05, softer: 0.35 }

const noise = createNoise(71)
const samples = new Array(LENGTH).fill(0)
for (const [hertz, count, pulses, size] of CRICKETS) {
  const first = ((noise() + 1) / 2) * (SECONDS / count)
  for (let i = 0; i < count; i += 1) {
    const at =
      first + (i * SECONDS) / count + UNEVEN.seconds * noise() + SECONDS
    const loud = size * (1 - (UNEVEN.softer * (noise() + 1)) / 2)
    for (let pulse = 0; pulse < pulses; pulse += 1) {
      const start = Math.round((at + pulse * PULSE.every) * RATE)
      // Each pulse of a chirp a little louder than the one before
      const swells = (pulse + 2) / (pulses + 1)
      for (let j = 0; j < PULSE.seconds * RATE; j += 1) {
        const time = j / RATE
        // One that comes at the end is heard on at the start.
        samples[(start + j) % LENGTH] +=
          loud *
          swells *
          Math.sin(2 * Math.PI * hertz * time) *
          smooth(time / 0.008) *
          smooth((PULSE.seconds - time) / 0.012)
      }
    }
  }
}

const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "crickets",
  samples.map((each) => (PEAK * each) / most),
)
