/* Things that are struck, and the room they are in, for the scripts that make sounds. */
import { createNoise, RATE, smooth } from "./wav.mjs"

/** Adds a sound to samples from a time in seconds on, so many times as loud. */
export const put = (samples, at, sound, size = 1) => {
  const start = Math.round(at * RATE)
  const count = Math.min(sound.length, samples.length - start)
  for (let i = 0; i < count; i += 1) samples[start + i] += size * sound[i]
}

/** The same, with its loudest moment at `peak`. */
export const loudest = (samples, peak) => {
  const most = samples.reduce((max, each) => Math.max(max, Math.abs(each)), 0)
  return samples.map((each) => (peak * each) / most)
}

/** Louder without its peaks being so: they are rounded off, more so with more `drive`. */
export const pressed = (samples, drive) =>
  loudest(samples, drive).map((each) => Math.tanh(each) / Math.tanh(drive))

/** Silent at both ends: comes in `rise` seconds, and goes in `fall`. */
export const ended = (samples, rise, fall) =>
  samples.map(
    (each, i) =>
      each *
      smooth(i / (rise * RATE)) *
      smooth((samples.length - 1 - i) / (fall * RATE)),
  )

/** As loud as `peak`, and silent at its end: for what is short. */
export const finished = (samples, peak) => {
  const seconds = samples.length / RATE
  const ended = samples.map(
    (each, i) => each * smooth((seconds - 0.012 - i / RATE) / 0.03),
  )
  return loudest(ended, peak)
}

/**
 * A loop of so many samples out of longer noise: what would come after its end fades
 * out under its start.
 */
export const looped = (long, length) => {
  const blend = long.length - length
  return long.slice(0, length).map((each, i) => {
    if (i >= blend) return each
    // Two noises that have nothing in common: so blended, they stay as loud.
    const turn = (Math.PI / 2) * (i / blend)
    return each * Math.sin(turn) + long[length + i] * Math.cos(turn)
  })
}

/**
 * One blow on something that rings at each of its parts, [hertz, seconds it takes to
 * die, how loud]. `touch` is how long the blow takes: what is soft has little high.
 */
export const struck = (parts, touch, seed) => {
  const noise = createNoise(seed)
  const longest = Math.max(...parts.map(([, dies]) => dies))
  const out = new Float64Array(Math.round(7 * longest * RATE))
  for (const [hertz, dies, loud] of parts) {
    // No two blows meet it in quite the same place.
    const size = loud * (1 + 0.35 * noise())
    const turn = (2 * Math.PI * hertz * (1 + 0.015 * noise())) / RATE
    for (let i = 0; i < Math.min(out.length, 7 * dies * RATE); i += 1) {
      const time = i / RATE
      out[i] +=
        size *
        Math.sin(turn * i) *
        Math.exp(-time / dies) *
        smooth(time / touch)
    }
  }
  return out
}

/** How many samples each way through the room takes: no two have a factor in common. */
const WAYS = [743, 859, 977, 1097, 1229, 1361, 1489, 1637]

/**
 * What comes back from the walls, without the sound itself. `seconds` is how long the
 * room rings, `size` how big it is, and `dull` the hertz above which walls swallow it.
 * With `round`, the end of the samples goes on into their start, as a loop does.
 */
export const roomOf = (
  samples,
  { seconds, size = 1, dull = 3500, round = false, rate = RATE },
) => {
  const ways = WAYS.map((each) => Math.round((each * size * rate) / RATE))
  const lines = ways.map((each) => new Float64Array(each))
  const kept = ways.map((each) => 10 ** ((-3 * each) / rate / seconds))
  const soften = 1 - Math.exp((-2 * Math.PI * dull) / rate)
  const lows = new Float64Array(ways.length)
  const out = new Float64Array(samples.length)
  const heard = new Float64Array(ways.length)
  for (let i = round ? -samples.length : 0; i < samples.length; i += 1) {
    const x = samples[i < 0 ? i + samples.length : i]
    let sum = 0
    for (let k = 0; k < ways.length; k += 1) {
      const at = (i + samples.length) % ways[k]
      lows[k] += soften * (lines[k][at] - lows[k])
      heard[k] = kept[k] * lows[k]
      sum += heard[k]
    }
    let mixed = 0
    for (let k = 0; k < ways.length; k += 1) {
      const at = (i + samples.length) % ways[k]
      lines[k][at] = x + heard[k] - (2 / ways.length) * sum
      mixed += (k % 2 ? -1 : 1) * heard[k]
    }
    if (i >= 0) out[i] = mixed / Math.sqrt(ways.length)
  }
  return out
}
