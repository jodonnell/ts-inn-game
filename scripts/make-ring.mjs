/*
 * Makes the ring of the old telephone at the front desk: two rings and a pause,
 * which plays over and over.
 *
 *   node scripts/make-ring.mjs
 *
 * It writes assets/sfx/ring.wav, the same every time. Change the numbers here,
 * run it again, and test/ui/ring.test.ts checks that it still goes with how the
 * phone shakes: see RING in src/render/deskPhone.ts.
 */
import { RATE, smooth, write } from "./wav.mjs"

/** When each of the two rings starts and ends, in seconds. */
const RINGS = [
  [0, 0.4],
  [0.6, 1],
]
const SECONDS = 2
const PEAK = 0.6

/** How often its clapper goes to and fro in a second, between two brass bells. */
const CLAPPER = 22
const BELLS = [1180, 1490]
/** How brass sounds: each part's pitch, its loudness, and how long it rings on. */
const PARTS = [
  [1, 1, 0.09],
  [2.03, 0.45, 0.07],
  [2.98, 0.3, 0.045],
  [4.17, 0.12, 0.025],
]
/** The hammer's touch isn't quite sudden, or it would hiss. */
const TOUCH = 0.0015

const blows = RINGS.flatMap(([start, end]) =>
  Array.from({ length: Math.round((end - start) * 2 * CLAPPER) }, (_, i) => ({
    at: start + 0.002 + i / (2 * CLAPPER),
    bell: BELLS[i % 2],
  })),
)

const samples = new Array(Math.round(SECONDS * RATE)).fill(0)
for (const { at, bell } of blows) {
  for (let i = Math.ceil(at * RATE); i < samples.length; i += 1) {
    const time = i / RATE - at
    if (time > 0.9) break
    for (const [pitch, loud, fall] of PARTS) {
      samples[i] +=
        loud *
        smooth(time / TOUCH) *
        Math.exp(-time / fall) *
        Math.sin(2 * Math.PI * bell * pitch * time)
    }
  }
}
// Nothing is left of it where it starts over.
const quiet = samples.map(
  (each, i) => each * smooth((SECONDS - 0.02 - i / RATE) / 0.3),
)
const most = quiet.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "ring",
  quiet.map((each) => (PEAK * each) / most),
)
