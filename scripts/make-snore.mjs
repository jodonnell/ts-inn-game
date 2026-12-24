/*
 * Makes the snore of a child who sleeps where they fell: a soft rattle in, and a
 * little puff out, with a whistle in it.
 *
 *   node scripts/make-snore.mjs
 *
 * It writes assets/sfx/snore.wav, the same every time. Change the numbers here, run it
 * again, and test/ui/snore.test.ts checks it.
 */
import { createLowPass, createNoise, RATE, smooth, write } from "./wav.mjs"

const PEAK = 0.5
const SECONDS = 2.3
/** From when to when they breathe in and out, in seconds. */
const IN = { from: 0.02, to: 1.05 }
const OUT = { from: 1.3, to: 2.2 }

/** From 0 up to 1 and back over a breath, which comes sooner than it goes. */
const breathAt = (time, { from, to }) => {
  const share = (time - from) / (to - from)
  return share <= 0 || share >= 1
    ? 0
    : smooth(share / 0.35) * smooth((1 - share) / 0.6)
}

const snore = () => {
  const [noise, air] = [createNoise(61), createNoise(62)]
  const [throat, softer, puff, puffs] = [1, 2, 3, 4].map(createLowPass)
  let [flutter, whistle] = [0, 0]
  return Array.from({ length: Math.round(SECONDS * RATE) }, (_, i) => {
    const time = i / RATE
    const [taken, given] = [breathAt(time, IN), breathAt(time, OUT)]
    // Something soft flaps at the back of the nose, faster as they draw more in.
    flutter += (34 + 14 * taken) / RATE
    const flap = Math.max(0, Math.sin(2 * Math.PI * flutter)) ** 3
    const rattle = softer(throat(noise(), 750), 900) * (0.25 + 2.6 * flap)
    whistle += (830 - 120 * smooth((time - OUT.from) / 0.8)) / RATE
    const out =
      0.5 * puffs(puff(air(), 1300), 1500) +
      0.05 * Math.sin(2 * Math.PI * whistle)
    return taken * rattle + given * out
  })
}

const samples = snore()
const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
write(
  "snore",
  samples.map((each) => (PEAK * each) / most),
)
