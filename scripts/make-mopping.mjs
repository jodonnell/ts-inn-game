/*
 * Makes the sound of a wet mop that goes to and fro on boards, out of noise and
 * small bubbles:
 *
 *   node scripts/make-mopping.mjs
 *
 * It writes assets/sfx/mopping.wav, the same every time, which plays over and
 * over: it starts and ends as the mop turns, when it is silent. Change the numbers
 * here, run it again, and test/ui/mopping.test.ts checks that it is still soft.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

/** As often as the mop is seen to go to and fro: see mopAt in src/render/poses.ts. */
const PER_SECOND = 1.3
/** How loud each stroke is, one to and the next fro, so that no two are the same. */
const STROKES = [1, 0.8, 0.92, 0.72, 0.97, 0.84, 0.88, 0.76]
const STROKE = 1 / (2 * PER_SECOND)
const PEAK = 0.5

/** The faster it goes, the brighter it is, between these, in hertz. */
const LOW = 450
const HIGH = 1500
/** What is lower than this sounds like wind. */
const RUMBLE = 200

/** Water that is pressed out: little blips that slide up. */
const BUBBLES = { perStroke: 5, size: 0.06, from: 350, to: 1100 }
const BUBBLE_SECONDS = 0.04

const LENGTH = Math.round(STROKES.length * STROKE * RATE)
const noise = createNoise(23)
const chance = () => (noise() + 1) / 2
const [one, two, under] = Array.from({ length: 3 }, createLowPass)

const samples = Array.from({ length: LENGTH }, (_, i) => {
  const strokes = i / RATE / STROKE
  const which = Math.min(STROKES.length - 1, Math.floor(strokes))
  const speed = Math.sin(Math.PI * (strokes - which))
  const hertz = LOW + (HIGH - LOW) * speed
  const cloth = two(one(noise(), hertz), hertz)
  return (cloth - under(cloth, RUMBLE)) * STROKES[which] * speed
})

STROKES.forEach((size, which) => {
  for (let i = 0; i < BUBBLES.perStroke; i += 1) {
    // None as it turns
    const start = Math.floor((which + 0.15 + 0.65 * chance()) * STROKE * RATE)
    const hertz = BUBBLES.from * (BUBBLES.to / BUBBLES.from) ** chance()
    const loud = BUBBLES.size * size * (0.3 + 0.7 * chance())
    for (let j = 0; j < BUBBLE_SECONDS * RATE; j += 1) {
      const time = j / RATE
      const slide = 1 + 6 * time
      samples[start + j] +=
        loud *
        Math.sin(2 * Math.PI * hertz * slide * time) *
        smooth(time / 0.004) *
        smooth((BUBBLE_SECONDS - time) / 0.03)
    }
  }
})

const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "mopping",
  samples.map((each) => (PEAK * each) / most),
)
