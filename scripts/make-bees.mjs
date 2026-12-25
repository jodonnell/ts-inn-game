/*
 * Makes the buzz of a swarm of bees:
 *
 *   node scripts/make-bees.mjs
 *
 * It writes assets/sfx/bees.wav, the same every time, which plays over and over: every
 * bee beats its wings a whole number of times in it, so its end goes on into its start.
 * It is dull, for nobody to mind it for long. test/ui/outdoors.test.ts checks it.
 */
import { loudest } from "./things.mjs"
import { createNoise, samplesOf, write } from "./wav.mjs"

const SECONDS = 5
const PEAK = 0.5
const BEES = 14
/** How often they beat their wings, in hertz, and how loud each overtone of that is. */
const WINGS = { from: 165, to: 245 }
const OVERTONES = [1, 0.6, 0.32, 0.16, 0.07]

const noise = createNoise(24)
const between = (from, to) => from + ((to - from) * (noise() + 1)) / 2
const whole = (hertz) => Math.round(hertz * SECONDS) / SECONDS

const bees = Array.from({ length: BEES }, () => ({
  wings: whole(between(WINGS.from, WINGS.to)),
  // It gets a little higher and lower, and nearer and further away.
  wavers: whole(between(0.6, 2.4)),
  comes: whole(between(0.4, 1.2)),
  phase: between(0, 2 * Math.PI),
}))

const samples = samplesOf(SECONDS, (time) =>
  bees.reduce((sum, { wings, wavers, comes, phase }) => {
    const round = 2 * Math.PI * time
    const turn =
      round * wings + 2.5 * Math.sin(round * wavers + phase) + 3 * phase
    const near = 0.7 + 0.3 * Math.sin(round * comes + 2 * phase)
    return (
      sum +
      near *
        OVERTONES.reduce(
          (all, loud, i) => all + loud * Math.sin((i + 1) * turn),
          0,
        )
    )
  }, 0),
)

write("bees", loudest(samples, PEAK))
