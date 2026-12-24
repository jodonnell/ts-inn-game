/*
 * Makes the sounds of a mouse in a panic: its squeak, and its tiny feet on the floor.
 *
 *   node scripts/make-mouse.mjs
 *
 * It writes assets/sfx/squeak.wav and patter.wav, the same every time. Change the
 * numbers here, run it again, and test/ui/mouse.test.ts checks them.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.6

const samplesOf = (seconds, at) =>
  Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE))
/** As loud as its loudest, and silent at its end. */
const finished = (samples) => {
  const seconds = samples.length / RATE
  const ended = samples.map(
    (each, i) => each * smooth((seconds - 0.012 - i / RATE) / 0.03),
  )
  const most = ended.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return ended.map((each) => (PEAK * each) / most)
}

/** "Eek-eek!": each starts here, lasts so long, and goes up and down between these. */
const EEKS = [
  { at: 0.005, long: 0.07, from: 1900, to: 2900, loud: 0.75 },
  { at: 0.115, long: 0.13, from: 2100, to: 3300, loud: 1 },
]
const squeak = () => {
  const noise = createNoise(41)
  const breath = createLowPass()
  let round = 0
  return samplesOf(0.32, (time) => {
    const eek = EEKS.findLast(({ at }) => time >= at) ?? EEKS[0]
    const share = Math.min(1, Math.max(0, (time - eek.at) / eek.long))
    const arch = Math.sin(Math.PI * Math.min(1, share * 0.85 + 0.1))
    // It is torn a little, as of something rubber.
    const torn = 1 + 0.02 * Math.sin(2 * Math.PI * 95 * time)
    round += ((eek.from + (eek.to - eek.from) * arch) * torn) / RATE
    const tone =
      Math.sin(2 * Math.PI * round) + 0.22 * Math.sin(4 * Math.PI * round)
    const air = 0.12 * breath(noise(), 5000)
    const loud = smooth(share / 0.15) * smooth((1 - share) / 0.4)
    return eek.loud * loud * (tone + air)
  })
}

/** Little claws on wood: when each comes, and how loud it is. */
const TAPS = [
  [0.004, 0.9],
  [0.05, 0.7],
  [0.104, 1],
  [0.152, 0.65],
  [0.206, 0.95],
  [0.252, 0.7],
]
const patter = () => {
  const noise = createNoise(43)
  const [claw, soft] = [createLowPass(), createLowPass()]
  return samplesOf(0.31, (time) => {
    const loud = TAPS.reduce(
      (sum, [at, size]) => sum + size * swell(time, at, 0.0015, 0.006),
      0,
    )
    const knock = TAPS.reduce(
      (sum, [at, size], i) =>
        time < at
          ? sum
          : sum +
            size *
              Math.exp(-(time - at) / 0.008) *
              Math.sin(2 * Math.PI * (620 + 60 * (i % 3)) * (time - at)),
      0,
    )
    return 0.8 * soft(claw(noise(), 2200), 2200) * loud + 0.35 * knock
  })
}

write("squeak", finished(squeak()))
write("patter", finished(patter()))
