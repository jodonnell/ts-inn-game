/*
 * Makes the sound of the numbers of the guest rooms as they fall off the doors: small
 * enamel plates that knock on floorboards, one after another, and bounce.
 *
 *   node scripts/make-clatter.mjs
 *
 * It writes assets/sfx/clatter.wav, the same every time. Change the numbers here, run it
 * again, and test/ui/clatter.test.ts checks what it is still to be.
 */
import { loudest } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const SECONDS = 1.4
const PEAK = 0.7

/** Each plate: when it lands, how loud, and how high it rings in hertz. */
const PLATES = [
  [0.01, 1, 1870],
  [0.13, 0.8, 2210],
  [0.21, 0.9, 1640],
  [0.38, 0.6, 2490],
  [0.52, 0.5, 1980],
]
/** Its bounces: how long after, and how much of its loudness is left. */
const BOUNCES = [
  [0, 1],
  [0.11, 0.45],
  [0.18, 0.25],
  [0.22, 0.13],
]
/** What rings in a plate, for its pitch: as for a flat thing, no chord. */
const PARTS = [
  [1, 1, 0.05],
  [1.59, 0.6, 0.035],
  [2.71, 0.4, 0.02],
]
/** How dull the floorboards are, in hertz. */
const WOOD = 900

const noise = createNoise(35)
const wood = createLowPass()
const knocks = PLATES.flatMap(([lands, loud, pitch]) =>
  BOUNCES.map(([after, left]) => [lands + after, loud * left, pitch]),
)

const samples = samplesOf(SECONDS, (time) => {
  const thud = 3 * wood(noise(), WOOD)
  const sum = knocks.reduce(
    (all, [at, loud, pitch]) =>
      all +
      loud *
        (thud * swell(time, at, 0.001, 0.015) +
          PARTS.reduce(
            (ring, [times, size, fall]) =>
              ring +
              0.5 *
                size *
                swell(time, at, 0.001, fall) *
                Math.sin(2 * Math.PI * pitch * times * (time - at)),
            0,
          )),
    0,
  )
  return sum * smooth((SECONDS - 0.02 - time) / 0.3)
})
write("clatter", loudest(samples, PEAK))
