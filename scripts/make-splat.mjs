/*
 * Makes the sound of food that lands in the trash:
 *
 *   node scripts/make-splat.mjs
 *
 * It writes assets/sfx/splat.wav, the same every time. Change the numbers here, run it again,
 * and test/ui/splat.test.ts checks them.
 */
import { finished } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.6

const splat = () => {
  const noise = createNoise(59)
  const [wet, soft] = [createLowPass(), createLowPass()]
  return samplesOf(0.32, (time) => {
    // A crack, and then all that is wet in it
    const crack = swell(time, 0.004, 0.001, 0.008) * noise()
    const pitch = 260 * Math.exp(-time / 0.09)
    const slop = swell(time, 0.02, 0.008, 0.07)
    const run = soft(wet(noise(), 900 + 900 * smooth(1 - time / 0.2)), 1800)
    return (
      0.5 * crack +
      slop * (1.6 * run + 0.5 * Math.sin(2 * Math.PI * pitch * time))
    )
  })
}

write("splat", finished(splat(), PEAK))
