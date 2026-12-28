/*
 * Makes what a surge sounds like, out of tones and noise:
 *
 *   node scripts/make-surge.mjs
 *
 * It writes assets/sfx/surge.wav, the same every time: a low tone that beats, a thin one far above
 * it, and air that presses on the windows. It plays over and over, louder as the surge comes, and
 * its end goes on into its start. test/game/ui/surgeSounds.test.ts checks it.
 */
import { looped, loudest } from "./things.mjs"
import { createLowPass, createNoise, RATE, samplesOf, write } from "./wav.mjs"

const SECONDS = 8
const BLEND_SECONDS = 2
const PEAK = 0.6
const LENGTH = SECONDS * RATE

/** In whole turns for each loop: pairs that are a little apart, so that they beat, and how loud. */
const TONES = [
  [55, 0.5],
  [55.5, 0.5],
  [82.5, 0.3],
  [83.25, 0.3],
  [116.5, 0.16],
  [1318.5, 0.018],
  [1319.25, 0.018],
]
/** Once in so many seconds the air presses. */
const PRESSES = 2

const noise = createNoise(41)
const [one, two] = Array.from({ length: 2 }, createLowPass)
const breath = () => two(one(noise(), 420), 420)
// The filters take a moment to fill.
for (let i = 0; i < RATE / 10; i += 1) breath()

const air = looped(
  Float64Array.from({ length: LENGTH + BLEND_SECONDS * RATE }, breath),
  LENGTH,
)
const tones = samplesOf(SECONDS, (time) =>
  TONES.reduce(
    (sum, [hertz, size], i) =>
      sum + size * Math.sin(2 * Math.PI * hertz * time + i),
    0,
  ),
)
const samples = tones.map((each, i) => {
  const press = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (PRESSES * RATE))
  return 0.6 * each + (1.2 + 2.4 * press) * air[i]
})

write("surge", loudest(samples, PEAK))
