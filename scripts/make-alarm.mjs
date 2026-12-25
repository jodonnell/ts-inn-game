/*
 * Makes the rattle of an old alarm clock, with a hammer between two small bells, which
 * plays over and over.
 *
 *   node scripts/make-alarm.mjs
 *
 * It writes assets/sfx/alarm.wav, the same every time. Change the numbers here,
 * run it again, and listen: it should be a nuisance, and no torture.
 */
import { loudest } from "./things.mjs"
import { RATE, smooth, write } from "./wav.mjs"

const SECONDS = 1.2
/** It rattles for so long of that, and then takes a breath, as it winds down. */
const RATTLES = 0.9
const PEAK = 0.5

/** How often the hammer goes to and fro in a second, between the two bells. */
const HAMMER = 14
const BELLS = [1760, 2090]
/** How thin brass sounds: each part's pitch, its loudness, and how long it rings on. */
const PARTS = [
  [1, 1, 0.05],
  [2.4, 0.3, 0.035],
  [3.7, 0.12, 0.02],
]
const TOUCH = 0.0015

const samples = new Array(Math.round(SECONDS * RATE)).fill(0)
const blows = Math.round(RATTLES * 2 * HAMMER)
for (let blow = 0; blow < blows; blow += 1) {
  const at = 0.002 + blow / (2 * HAMMER)
  for (let i = Math.ceil(at * RATE); i < samples.length; i += 1) {
    const time = i / RATE - at
    if (time > 0.4) break
    for (const [pitch, loud, fall] of PARTS) {
      samples[i] +=
        loud *
        smooth(time / TOUCH) *
        Math.exp(-time / fall) *
        Math.sin(2 * Math.PI * BELLS[blow % 2] * pitch * time)
    }
  }
}
// Nothing is left of it where it starts over.
const quiet = samples.map(
  (each, i) => each * smooth((SECONDS - 0.02 - i / RATE) / 0.1),
)
write("alarm", loudest(quiet, PEAK))
