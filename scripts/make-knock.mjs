/*
 * Makes three raps of a knuckle on a door:
 *
 *   node scripts/make-knock.mjs
 *
 * It writes assets/sfx/knock.wav, the same every time. Change the numbers here, run it again,
 * and test/ui/knock.test.ts checks it.
 */
import { finished } from "./things.mjs"
import { createLowPass, createNoise, samplesOf, swell, write } from "./wav.mjs"

const PEAK = 0.75

/** When each comes, in seconds, and how hard. */
const RAPS = [
  [0.002, 0.85],
  [0.222, 0.8],
  [0.442, 1],
]

const knock = () => {
  const noise = createNoise(41)
  const wood = createLowPass()
  return samplesOf(0.72, (time) => {
    const grain = wood(noise(), 1500)
    return RAPS.reduce((sum, [at, hard]) => {
      const since = time - at
      if (since < 0) return sum
      const ring = (hertz, falls) =>
        swell(time, at, 0.0015, falls) * Math.sin(2 * Math.PI * hertz * since)
      const rap =
        ring(168, 0.026) + 0.6 * ring(412, 0.013) + 0.25 * ring(905, 0.006)
      return sum + hard * (rap + 0.5 * swell(time, at, 0.001, 0.005) * grain)
    }, 0)
  })
}

write("knock", finished(knock(), PEAK))
