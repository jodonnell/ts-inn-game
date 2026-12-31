/*
 * Makes the sound of tiny feet on a floor:
 *
 *   node scripts/make-patter.mjs
 *
 * It writes assets/sfx/patter.wav, the same every time. Change the numbers here and run it
 * again.
 */
import { finished } from "./things.mjs"
import { createLowPass, createNoise, samplesOf, swell, write } from "./wav.mjs"

const PEAK = 0.6

/** Little claws on wood: when each comes, and how loud it is. */
const TAPS = [
  [0.004, 0.9],
  [0.05, 0.7],
  [0.104, 1],
  [0.152, 0.65],
  [0.206, 0.95],
  [0.252, 0.7],
]
const patter = () => {
  const noise = createNoise(43)
  const [claw, soft] = [createLowPass(), createLowPass()]
  return samplesOf(0.31, (time) => {
    const loud = TAPS.reduce(
      (sum, [at, size]) => sum + size * swell(time, at, 0.0015, 0.006),
      0,
    )
    const knock = TAPS.reduce(
      (sum, [at, size], i) =>
        time < at
          ? sum
          : sum +
            size *
              Math.exp(-(time - at) / 0.008) *
              Math.sin(2 * Math.PI * (620 + 60 * (i % 3)) * (time - at)),
      0,
    )
    return 0.8 * soft(claw(noise(), 2200), 2200) * loud + 0.35 * knock
  })
}
write("patter", finished(patter(), PEAK))
