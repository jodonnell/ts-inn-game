/*
 * Makes the thump of the box that is shoved off the front desk:
 *
 *   node scripts/make-clunk.mjs
 *
 * It writes assets/sfx/clunk.wav, the same every time: a heavy box that comes down on
 * floorboards, with a drum that knocks inside it and a loose panel that rattles after.
 * Change the numbers here, run it again, and test/ui/clunk.test.ts checks it.
 */
import { finished } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.8

/** When the panel rattles, in seconds, and how hard. */
const RATTLES = [
  [0.055, 0.5],
  [0.088, 0.32],
  [0.115, 0.18],
]

const clunk = () => {
  const noise = createNoise(83)
  const [boards, tin] = [createLowPass(), createLowPass()]
  let round = 0
  return samplesOf(0.32, (time) => {
    round += (52 + 70 * Math.exp(-time / 0.02)) / RATE
    const thud = swell(time, 0.002, 0.004, 0.07) * Math.sin(2 * Math.PI * round)
    const wood = 0.8 * swell(time, 0.001, 0.002, 0.018) * boards(noise(), 700)
    const drum =
      0.35 *
      swell(time, 0.004, 0.002, 0.05) *
      (Math.sin(2 * Math.PI * 187 * time) +
        0.6 * Math.sin(2 * Math.PI * 311 * time))
    const sheet = tin(noise(), 3200)
    const rattle = RATTLES.reduce(
      (sum, [at, hard]) => sum + hard * swell(time, at, 0.001, 0.009) * sheet,
      0,
    )
    return thud + wood + drum + 0.7 * rattle
  })
}

write("clunk", finished(clunk(), PEAK))
