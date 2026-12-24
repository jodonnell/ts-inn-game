/*
 * Makes the bite of the goose, and the yelp of whom it bites:
 *
 *   node scripts/make-bite.mjs
 *
 * It writes assets/sfx/chomp.wav and yelp.wav, the same every time. The bite is as in an
 * old cartoon: a beak that claps shut, and at once a hollow, rubbery "womp" under it. The
 * yelp is an "ow!" that leaps up and slides down. Change the numbers here, run it again,
 * and test/ui/goose.test.ts checks them.
 */
import { lineOf, speak } from "./throat.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.8

/** As loud as its loudest, and silent at its end. */
const finished = (samples) => {
  const seconds = samples.length / RATE
  const ended = Array.from(
    samples,
    (each, i) => each * smooth((seconds - 0.012 - i / RATE) / 0.03),
  )
  const most = ended.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return ended.map((each) => (PEAK * each) / most)
}

/** When the beak claps shut, twice as good as at once, and how hard. */
const CLAPS = [
  [0.012, 0.55],
  [0.075, 1],
]
const chomp = () => {
  const noise = createNoise(71)
  const [dull, duller] = [createLowPass(), createLowPass()]
  let round = 0
  return Array.from({ length: Math.round(0.34 * RATE) }, (_, i) => {
    const time = i / RATE
    const clack = CLAPS.reduce(
      (sum, [at, hard]) =>
        sum +
        hard * swell(time, at, 0.001, 0.012) * dull(noise(), 5200) +
        (time < at
          ? 0
          : 0.55 *
            hard *
            Math.exp(-(time - at) / 0.016) *
            Math.sin(2 * Math.PI * 980 * (time - at))),
      0,
    )
    // Down and up again, as of something soft
    const since = Math.max(0, time - 0.08)
    const hertz = 95 + 210 * Math.exp(-since / 0.035) + 260 * since
    round += hertz / RATE
    const womp =
      swell(time, 0.078, 0.006, 0.09) *
      (Math.sin(2 * Math.PI * round) + 0.3 * Math.sin(4 * Math.PI * round))
    const cloth = 0.25 * swell(time, 0.09, 0.02, 0.05) * duller(noise(), 900)
    return 0.8 * clack + 0.9 * womp + cloth
  })
}

/** The mouth is wide open at first, "a", and then all but shut, "oo". */
const AH = [
  [860, 160, 1],
  [1420, 200, 0.7],
  [2800, 320, 0.35],
  [3900, 500, 0.2],
]
const OO = [
  [420, 120, 1],
  [920, 160, 0.4],
  [2500, 320, 0.12],
  [3600, 500, 0.06],
]
const YELP = 0.46
const yelp = () => {
  const height = lineOf([
    [0, 330],
    [0.05, 520],
    [0.13, 760],
    [0.24, 640],
    [YELP, 340],
  ])
  const shuts = (time) => smooth((time - 0.17) / 0.2)
  return speak({
    ...{ seconds: YELP, seed: 73, tilt: 1.05, highest: 8000 },
    pitch: (time) =>
      height(time) * (1 + 0.012 * Math.sin(2 * Math.PI * 9 * time)),
    mouth: (time) =>
      AH.map((formant, i) =>
        formant.map((each, j) => each + (OO[i][j] - each) * shuts(time)),
      ),
    loud: (time) => smooth(time / 0.02) * smooth((YELP - time) / 0.2),
    breath: (time) => 0.05 * smooth(time / 0.01) * smooth((YELP - time) / 0.1),
    rough: (time) => 0.35 * smooth((0.2 - time) / 0.1),
  })
}

write("chomp", finished(chomp()))
write("yelp", finished(yelp()))
