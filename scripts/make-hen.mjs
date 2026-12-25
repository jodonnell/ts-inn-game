/*
 * Makes the sounds of the hen: her clucks as she walks about, how she tells everybody that
 * she has laid an egg, and what one does that is stepped on.
 *
 *   node scripts/make-hen.mjs
 *
 * It writes assets/sfx/cluck.wav, cackle.wav and splat.wav, the same every time. Change the
 * numbers here, run it again, and test/ui/hen.test.ts checks them.
 */
import { finished } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.6

/** Calls one after another: each starts here, lasts so long, and slides from pitch to pitch. */
const called = (seconds, seed, calls) => {
  const noise = createNoise(seed)
  const breath = createLowPass()
  let round = 0
  return samplesOf(seconds, (time) => {
    const call = calls.findLast(({ at }) => time >= at) ?? calls[0]
    const share = Math.min(1, Math.max(0, (time - call.at) / call.long))
    // It is rough, as of a throat that is too small for it.
    const rough = 1 + 0.03 * Math.sin(2 * Math.PI * 70 * time)
    round +=
      ((call.from + (call.to - call.from) * smooth(share)) * rough) / RATE
    const voice = [1, 0.7, 0.5, 0.3, 0.15].reduce(
      (sum, size, i) => sum + size * Math.sin(2 * Math.PI * (i + 1) * round),
      0,
    )
    const air = 0.5 * breath(noise(), 2500)
    const loud = smooth(share / 0.12) * smooth((1 - share) / 0.6)
    return call.loud * loud * (voice + air)
  })
}

const bok = (at, loud = 0.8) => ({ at, long: 0.09, from: 520, to: 340, loud })

const splat = () => {
  const noise = createNoise(59)
  const [wet, soft] = [createLowPass(), createLowPass()]
  return samplesOf(0.32, (time) => {
    // The shell, and then all that is in it
    const shell = swell(time, 0.004, 0.001, 0.008) * noise()
    const pitch = 260 * Math.exp(-time / 0.09)
    const slop = swell(time, 0.02, 0.008, 0.07)
    const run = soft(wet(noise(), 900 + 900 * smooth(1 - time / 0.2)), 1800)
    return (
      0.5 * shell +
      slop * (1.6 * run + 0.5 * Math.sin(2 * Math.PI * pitch * time))
    )
  })
}

write("cluck", finished(called(0.36, 47, [bok(0.005), bok(0.19, 0.6)]), PEAK))
write(
  "cackle",
  finished(
    called(0.95, 53, [
      ...[bok(0.005, 0.6), bok(0.15, 0.65), bok(0.3, 0.7)],
      // "ba-GAWK!"
      { at: 0.45, long: 0.42, from: 560, to: 980, loud: 1 },
    ]),
    PEAK,
  ),
)
write("splat", finished(splat(), PEAK))
