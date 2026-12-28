/*
 * Makes the scrubber in the lean-to, out of tones and noise:
 *
 *   node scripts/make-scrubber.mjs
 *
 * It writes assets/sfx/scrubber.wav, the same every time: the hum of its fan and the air that
 * goes through it, which play over and over, as its end goes on into its start.
 * test/game/ui/scrubberSounds.test.ts checks it.
 */
import { looped, loudest } from "./things.mjs"
import { createLowPass, createNoise, RATE, samplesOf, write } from "./wav.mjs"

const SECONDS = 5
/** For so long, what would come after its end fades out under its start. */
const BLEND_SECONDS = 1
const PEAK = 0.5

const LENGTH = SECONDS * RATE
const BLEND = BLEND_SECONDS * RATE

/** The tones of its motor, in whole turns for each loop, and how loud each is. */
const TONES = [
  [98, 0.5],
  [196, 0.32],
  [294, 0.14],
  [392.4, 0.07],
]
/** Its blades go by so many times a second, which the air gets louder and softer by. */
const BLADES = 9

const noise = createNoise(97)
const [one, two, under] = Array.from({ length: 3 }, createLowPass)
const breath = () => {
  const soft = two(one(noise(), 900), 900)
  return soft - under(soft, 180)
}
// The filters take a moment to fill.
for (let i = 0; i < RATE / 10; i += 1) breath()

const air = looped(
  Float64Array.from({ length: LENGTH + BLEND }, breath),
  LENGTH,
)
const motor = samplesOf(SECONDS, (time) =>
  TONES.reduce(
    (sum, [hertz, size], i) =>
      sum + size * Math.sin(2 * Math.PI * hertz * time + i),
    0,
  ),
)
const samples = motor.map((each, i) => {
  const beat = 1 + 0.12 * Math.sin((2 * Math.PI * BLADES * i) / RATE)
  return beat * (0.55 * each + 2.2 * air[i])
})

write("scrubber", loudest(samples, PEAK))
