/*
 * Makes the sound of a drop that lands in water:
 *
 *   node scripts/make-drip.mjs
 *
 * It writes assets/sfx/drip.wav, the same every time: a tick, and a small round tone that
 * slides up as it dies away. test/ui/drip.test.ts checks what can be told of it without
 * listening. It is played higher the fuller a bucket is: see src/session/sounds/water.ts.
 */
import { loudest } from "./things.mjs"
import { samplesOf, smooth, write } from "./wav.mjs"

const TAU = 2 * Math.PI
const DRIP = { seconds: 0.24, peak: 0.7, hertz: 620, slide: 0.9 }

let turn = 0
let before = 0
const samples = samplesOf(DRIP.seconds, (time) => {
  const share = time / DRIP.seconds
  turn += TAU * DRIP.hertz * (1 + DRIP.slide * share) * (time - before)
  before = time
  const loud = smooth(time / 0.003) * (1 - smooth(share)) ** 3
  return loud * (Math.sin(turn) + 0.2 * Math.sin(2.4 * turn))
})

write("drip", loudest(samples, DRIP.peak))
