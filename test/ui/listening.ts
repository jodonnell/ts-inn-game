import { readFileSync } from "node:fs"
import { expect } from "vitest"

/*
 * What can be told about the sounds that scripts make, without hearing them.
 */

export const RATE = 22050

/** The sound of a file, with each sample from -1 to 1. */
export const listenTo = (name: string) => {
  const file = readFileSync(`assets/sfx/${name}.wav`)
  expect(file.toString("latin1", 0, 4)).toBe("RIFF")
  expect([file.readUInt16LE(22), file.readUInt32LE(24)]).toEqual([1, RATE])
  return Array.from(
    { length: (file.length - 44) / 2 },
    (_, i) => file.readInt16LE(44 + 2 * i) / 32768,
  )
}
/** How loud it is over each tenth of a second. */
export const loudnessOf = (samples: readonly number[]) =>
  Array.from({ length: Math.floor((10 * samples.length) / RATE) }, (_, i) => {
    const part = samples.slice((i * RATE) / 10, ((i + 1) * RATE) / 10)
    return Math.sqrt(
      part.reduce((sum, each) => sum + each ** 2, 0) / part.length,
    )
  })
/** How much it jumps from sample to sample: the more, the sharper it is. */
export const sharpnessOf = (samples: readonly number[]) =>
  Math.max(...loudnessOf(samples.slice(1).map((each, i) => each - samples[i])))
