/*
 * Makes the sounds of a door: its hinges creak as it swings open, and it latches
 * as it swings shut.
 *
 *   node scripts/make-door.mjs
 *
 * It writes assets/sfx/creak.wav and latch.wav, the same every time. Change the
 * numbers here, run it again, and test/ui/door.test.ts checks them.
 */
import {
  createLowPass,
  createNoise,
  RATE,
  smooth,
  swell,
  write,
} from "./wav.mjs"

const PEAK = 0.5

/** As long as the door takes to swing, in seconds, as in src/render. */
const SWING = 0.5

const samplesOf = (seconds, at) =>
  Array.from({ length: Math.round(seconds * RATE) }, (_, i) => at(i / RATE))

const loudest = (samples, peak) => {
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each) => (peak * each) / most)
}

/*
 * The creak: a hinge that sticks and slips, many times a second. Each slip is
 * a knock that the wood of the door rings with. It slips faster as the door
 * gets going, and slower as it stops.
 */
const creak = () => {
  const SECONDS = 0.6
  /** How often it slips, in hertz: from, at its fastest, and at the end. */
  const SLIPS = [150, 290, 210]
  /** The wood, in hertz, and how quickly each knock dies in it. */
  const WOOD = 700
  const RING = 0.004
  const noise = createNoise(7)
  const [one, two, under] = Array.from({ length: 3 }, createLowPass)
  let phase = 0
  let knocked = -1
  return samplesOf(SECONDS, (time) => {
    const share = time / SECONDS
    const [from, top, end] = SLIPS
    const hertz =
      share < 0.4
        ? from + (top - from) * smooth(share / 0.4)
        : top + (end - top) * smooth((share - 0.4) / 0.6)
    // Never quite regular
    phase += (hertz * (1 + 0.25 * noise())) / RATE
    if (phase >= 1) {
      phase -= 1
      knocked = time
    }
    const since = time - knocked
    const knock =
      knocked < 0
        ? 0
        : Math.exp(-since / RING) * Math.sin(2 * Math.PI * WOOD * since)
    const rough = knock + 0.15 * noise() * Math.exp(-since / (2 * RING))
    const dull = two(one(rough, 1200), 1200)
    const loud = smooth(time / 0.05) * smooth((SECONDS - 0.01 - time) / 0.15)
    // Louder as it swings fastest
    const swing = 0.6 + 0.4 * Math.sin(Math.PI * Math.min(1, share * 1.2))
    return (dull - under(dull, 200)) * loud * swing
  })
}

/*
 * The latch: the door goes through the air, softly, and at the end of its
 * swing it meets the frame with a knock of wood and the click of the latch.
 */
const latch = () => {
  const SECONDS = 0.75
  /** When it meets the frame. */
  const SHUT = SWING - 0.04
  const noise = createNoise(21)
  const [air, airUnder, click, clickUnder] = Array.from(
    { length: 4 },
    createLowPass,
  )
  return samplesOf(SECONDS, (time) => {
    const breath = air(noise(), 600)
    const whoosh =
      (breath - airUnder(breath, 150)) *
      0.25 *
      smooth(time / 0.3) *
      smooth((SHUT - time) / 0.08)
    const since = time - SHUT
    if (since < 0) return whoosh
    const thud =
      swell(time, SHUT, 0.002, 0.05) * Math.sin(2 * Math.PI * 110 * since)
    const tap = swell(time, SHUT, 0.001, 0.012)
    const metal =
      swell(time, SHUT + 0.012, 0.001, 0.03) *
      Math.sin(2 * Math.PI * 2300 * since)
    const knock = click(noise() * tap, 5000)
    const end = smooth((SECONDS - 0.01 - time) / 0.15)
    return (
      (whoosh +
        1.2 * thud +
        4 * (knock - clickUnder(knock, 300)) +
        0.25 * metal) *
      end
    )
  })
}

write("creak", loudest(creak(), PEAK))
write("latch", loudest(latch(), PEAK))
