/*
 * Makes what the roadside town is heard by:
 *
 *   node scripts/make-roadside.mjs
 *
 * It writes these into assets/sfx, the same every time, and each goes round and round:
 *
 *   neon.wav     the pink tubes of the diner, which buzz and crackle
 *   tubes.wav    the cold hum of the lights over the pumps
 *   jukebox.wav  a slow old song that nobody has turned off, on a record that is worn
 *   pump.wav     a petrol pump that wants to be heard in the next county
 *   siphon.wav   a stroke of the hand pump that gets fuel out of a car
 */
import { finished, looped, loudest, pressed } from "./things.mjs"
import {
  createLowPass,
  createNoise,
  RATE,
  samplesOf,
  swell,
  write,
} from "./wav.mjs"

const wave = (hertz, time) => Math.sin(2 * Math.PI * hertz * time)
const sumOf = (parts, time) =>
  parts.reduce((sum, [hertz, size]) => sum + size * wave(hertz, time), 0)
/** Goes round without a seam, as all of its waves end with it. */
const rounded = (seconds, at) => {
  const length = Math.round(seconds * RATE)
  return looped(samplesOf(seconds + 0.25, at), length)
}

// The mains hum twice in each wave, and the tubes rattle with it.
{
  const noise = createNoise(11)
  const low = createLowPass()
  const crackles = [0.42, 0.47, 0.53, 1.61, 2.9, 2.94, 3.02]
  const at = (time) => {
    const mains = Math.abs(wave(60, time)) ** 6
    const crack = crackles.reduce(
      (sum, each) => sum + (time > each ? Math.exp((each - time) / 0.012) : 0),
      0,
    )
    return (
      (0.5 * mains + 0.18 * wave(240, time) + 0.1 * wave(480, time)) *
        (1 - 0.25 * crack) +
      low(noise(), 5200) * (0.25 * mains + 1.1 * crack)
    )
  }
  write("neon", loudest(rounded(4, at), 0.5))
}

{
  const noise = createNoise(23)
  const low = createLowPass()
  const hum = [
    [120, 0.6],
    [240, 0.32],
    [360, 0.2],
    [600, 0.09],
    [1200, 0.05],
  ]
  const at = (time) =>
    sumOf(hum, time) * (1 + 0.12 * wave(0.5, time)) + 0.25 * low(noise(), 900)
  write("tubes", loudest(rounded(4, at), 0.4))
}

// Twelve to the bar, and four chords that have gone round since the fifties.
{
  const EIGHTH = 0.27
  const CHORDS = [
    [130.8, [261.6, 329.6, 392]],
    [110, [220, 261.6, 329.6]],
    [87.3, [220, 261.6, 349.2]],
    [98, [246.9, 293.7, 392]],
  ]
  const TUNE = [
    [659.3, 0, 5],
    [587.3, 6, 2],
    [523.3, 9, 3],
    [523.3, 12, 6],
    [440, 18, 5],
    [523.3, 24, 3],
    [587.3, 27, 3],
    [659.3, 30, 5],
    [587.3, 36, 9],
  ]
  const BEATS = CHORDS.length * 12
  const SECONDS = BEATS * EIGHTH
  const noise = createNoise(5)
  const [low, dull] = [createLowPass(), createLowPass()]
  const strike = (hertz, since, fall) =>
    since < 0
      ? 0
      : Math.min(1, since / 0.008) *
        Math.exp(-since / fall) *
        (wave(hertz, since) +
          0.35 * wave(2 * hertz, since) +
          0.12 * wave(3 * hertz, since))
  const at = (time) => {
    // A record that isn't quite round
    const now = (time + 0.0016 * wave(0.55, time) + SECONDS) % SECONDS
    const beat = Math.floor(now / EIGHTH)
    const since = now - beat * EIGHTH
    const [bass, chord] = CHORDS[Math.floor(beat / 12) % CHORDS.length]
    const sum =
      chord.reduce((all, each) => all + 0.17 * strike(each, since, 0.22), 0) +
      0.5 * strike(bass, now % (6 * EIGHTH), 0.5) +
      TUNE.reduce((all, [hertz, from, many]) => {
        const gone = now - from * EIGHTH
        if (gone < 0 || gone > many * EIGHTH) return all
        const wobbles = hertz * (1 + 0.0012 * wave(5.2, gone))
        const fades = Math.min(1, gone / 0.06, (many * EIGHTH - gone) / 0.12)
        return (
          all +
          0.3 * fades * (wave(wobbles, gone) + 0.2 * wave(2 * wobbles, gone))
        )
      }, 0)
    const scratch = noise()
    const ticks = Math.abs(scratch) > 0.9994 ? 0.6 * scratch : 0
    return dull(sum + ticks, 2300) + 0.05 * low(scratch, 3000)
  }
  write("jukebox", loudest(samplesOf(SECONDS, at), 0.5))
}

{
  const noise = createNoise(41)
  const [low, high] = [createLowPass(), createLowPass()]
  const motor = [
    [48, 0.7],
    [96, 0.6],
    [144, 0.42],
    [192, 0.3],
    [336, 0.16],
  ]
  /** Its bearing knocks so often in a second. */
  const KNOCKS = 6
  const at = (time) => {
    const since = (time % (1 / KNOCKS)) + 0.0001
    const isHard = Math.floor(time * KNOCKS) % 3 === 0
    const knock =
      Math.exp(-since / 0.018) *
      (wave(210, since) + 0.6 * wave(1130, since) + 0.4 * noise())
    const hiss = noise()
    return (
      sumOf(motor, time) * (0.8 + 0.2 * wave(KNOCKS, time)) +
      (isHard ? 1.5 : 0.8) * knock +
      0.35 * (high(hiss, 6000) - low(hiss, 1200))
    )
  }
  write(
    "pump",
    pressed(rounded(2, at), 1.6).map((each) => 0.7 * each),
  )
}

// One stroke of a small hand pump: its leather squeaks, and the fuel gurgles down the hose.
{
  const noise = createNoise(59)
  const [low, body] = [createLowPass(), createLowPass()]
  const SECONDS = 0.84
  const bubbles = [0.3, 0.37, 0.42, 0.5, 0.55, 0.63, 0.69]
  const at = (time) => {
    const squeaks = swell(time, 0.02, 0.05, 0.14) * wave(610 + 420 * time, time)
    const breath = swell(time, 0.04, 0.12, 0.16) * low(noise(), 1500)
    const gurgle = bubbles.reduce((sum, from, i) => {
      const since = time - from
      if (since < 0) return sum
      const hertz = 190 + 45 * (i % 3) + 900 * since
      return sum + Math.exp(-since / 0.028) * wave(hertz, since)
    }, 0)
    return body(0.1 * squeaks + 0.9 * breath + 0.5 * gurgle, 2600)
  }
  write("siphon", finished(samplesOf(SECONDS, at), 0.24))
}
