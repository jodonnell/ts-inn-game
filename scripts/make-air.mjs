/*
 * Makes the soft air that is heard outside when it doesn't rain, out of noise:
 *
 *   node scripts/make-air.mjs
 *
 * It writes assets/sfx/air.wav, the same every time, which plays over and over:
 * its end goes on into its start. It is steady, and the game makes it come and go
 * (see `breezeAt` in src/session/outdoors.ts), or one would notice each time it
 * comes round. test/ui/outdoors.test.ts checks it.
 */
import { createLowPass, createNoise, RATE, write } from "./wav.mjs"

const SECONDS = 6
/** For so long, what would come after its end fades out under its start. */
const BLEND_SECONDS = 1.5
const PEAK = 0.35

const LENGTH = SECONDS * RATE
const BLEND = BLEND_SECONDS * RATE

/** Leaves far off, and what is lower than small speakers have. */
const HIGH = 750
const RUMBLE = 160

const noise = createNoise(61)
const [one, two, three, under, deeper] = Array.from(
  { length: 5 },
  createLowPass,
)
const next = () => {
  const soft = three(two(one(noise(), HIGH), HIGH), 1.6 * HIGH)
  const high = soft - under(soft, RUMBLE)
  return high - deeper(high, RUMBLE)
}
// The filters take a moment to fill.
for (let i = 0; i < RATE / 10; i += 1) next()
const long = Array.from({ length: LENGTH + BLEND }, next)
const samples = long.slice(0, LENGTH).map((each, i) => {
  if (i >= BLEND) return each
  // Two noises that have nothing in common: so blended, they stay as loud.
  const turn = (Math.PI / 2) * (i / BLEND)
  return each * Math.sin(turn) + long[LENGTH + i] * Math.cos(turn)
})

const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "air",
  samples.map((each) => (PEAK * each) / most),
)
