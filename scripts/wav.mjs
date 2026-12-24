/* What the scripts that make sounds share. */
import { writeFileSync } from "node:fs"

/** Samples a second: enough, as none of them has anything over 10 kHz to lose. */
export const RATE = 22050

/** From 0 to 1, starting and ending gently. */
export const smooth = (share) => {
  const t = Math.min(1, Math.max(0, share))
  return t * t * (3 - 2 * t)
}

/** Anything from -1 to 1, the same every time (mulberry32, as in the game). */
export const createNoise = (seed) => {
  let state = seed
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let bits = Math.imul(state ^ (state >>> 15), state | 1)
    bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
    return ((bits ^ (bits >>> 14)) >>> 0) / 2 ** 31 - 1
  }
}

/** So many seconds of what `at` gives for each moment, in seconds from the start. */
export const samplesOf = (seconds, at) =>
  Float64Array.from({ length: Math.round(seconds * RATE) }, (_, i) =>
    at(i / RATE),
  )

/**
 * Keeps what is lower than so many hertz, gently, of so many samples a second. Call it
 * for each sample.
 */
export const lowPassAt = (rate) => {
  let kept = 0
  return (value, hertz) =>
    (kept += (value - kept) * (1 - Math.exp((-2 * Math.PI * hertz) / rate)))
}
export const createLowPass = () => lowPassAt(RATE)

/** Goes up in `rise` seconds from `start`, and then dies away. */
export const swell = (time, start, rise, fall) =>
  time < start
    ? 0
    : smooth((time - start) / rise) *
      Math.exp(-Math.max(0, time - start - rise) / fall)

/**
 * Writes samples from -1 to 1 to a file, for each channel, with so many a second.
 * `scale` is what 1 becomes. Returns how many bytes it has.
 */
export const writeWav = (file, channels, rate, scale = 32767) => {
  const each = 2 * channels.length
  const size = each * channels[0].length
  const bytes = Buffer.alloc(44 + size)
  bytes.write("RIFF", 0)
  bytes.writeUInt32LE(36 + size, 4)
  bytes.write("WAVEfmt ", 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(channels.length, 22)
  bytes.writeUInt32LE(rate, 24)
  bytes.writeUInt32LE(each * rate, 28)
  bytes.writeUInt16LE(each, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write("data", 36)
  bytes.writeUInt32LE(size, 40)
  channels.forEach((samples, channel) =>
    samples.forEach((sample, i) =>
      bytes.writeInt16LE(
        Math.round(sample * scale),
        44 + each * i + 2 * channel,
      ),
    ),
  )
  writeFileSync(file, bytes)
  return bytes.length
}

/** Writes samples from -1 to 1 to assets/sfx. */
export const write = (name, samples) => {
  const path = new URL(`../assets/sfx/${name}.wav`, import.meta.url)
  const size = writeWav(path, [samples], RATE)
  console.log(`${path.pathname}: ${(size / 1024).toFixed(0)} kB`)
}
