/* What the scripts that make sounds share. */
/* global console */
import { writeFileSync } from "node:fs"

/** Samples a second: enough, as none of them has anything over 10 kHz to lose. */
export const RATE = 22050

/** From 0 to 1, starting and ending gently. */
export const smooth = (share) => {
  const t = Math.min(1, Math.max(0, share))
  return t * t * (3 - 2 * t)
}

/** Writes samples from -1 to 1 to assets/sfx. */
export const write = (name, samples) => {
  const file = new Uint8Array(44 + 2 * samples.length)
  const view = new DataView(file.buffer)
  const text = (at, letters) =>
    [...letters].forEach((each, i) => view.setUint8(at + i, each.charCodeAt(0)))
  text(0, "RIFF")
  view.setUint32(4, file.length - 8, true)
  text(8, "WAVEfmt ")
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, RATE, true)
  view.setUint32(28, 2 * RATE, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, "data")
  view.setUint32(40, 2 * samples.length, true)
  samples.forEach((each, i) =>
    view.setInt16(44 + 2 * i, Math.round(each * 32767), true),
  )
  const path = new URL(`../assets/sfx/${name}.wav`, import.meta.url)
  writeFileSync(path, file)
  console.log(`${path.pathname}: ${(file.length / 1024).toFixed(0)} kB`)
}
