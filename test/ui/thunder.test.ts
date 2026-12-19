import { readFileSync } from "node:fs"
import { describe, expect, it } from "vitest"

/*
 * The thunder that scripts/make-thunder.mjs makes: what can be told about it
 * without listening.
 */

const RATE = 22050

/** The sound of a file, with each sample from -1 to 1. */
const listenTo = (name: string) => {
  const file = readFileSync(`assets/sfx/${name}.wav`)
  expect(file.toString("latin1", 0, 4)).toBe("RIFF")
  expect([file.readUInt16LE(22), file.readUInt32LE(24)]).toEqual([1, RATE])
  return Array.from(
    { length: (file.length - 44) / 2 },
    (_, i) => file.readInt16LE(44 + 2 * i) / 32768,
  )
}
/** How loud it is over each tenth of a second. */
const loudnessOf = (samples: readonly number[]) =>
  Array.from({ length: Math.floor((10 * samples.length) / RATE) }, (_, i) => {
    const part = samples.slice((i * RATE) / 10, ((i + 1) * RATE) / 10)
    return Math.sqrt(
      part.reduce((sum, each) => sum + each ** 2, 0) / part.length,
    )
  })
/** How much it jumps from sample to sample: the more, the sharper it is. */
const sharpnessOf = (samples: readonly number[]) =>
  Math.max(...loudnessOf(samples.slice(1).map((each, i) => each - samples[i])))

describe.each(["thunderclap", "rumble"])("the %s", (name) => {
  const samples = listenTo(name)

  it("is loud but never clipped", () => {
    const peak = samples.reduce((most, each) => Math.max(most, Math.abs(each)))
    expect(peak).toBeGreaterThan(0.5)
    expect(peak).toBeLessThan(0.95)
  })

  it("starts from silence and dies away to it, over a few seconds", () => {
    expect(samples.length / RATE).toBeGreaterThan(4)
    expect(samples.length / RATE).toBeLessThan(10)
    expect(Math.abs(samples[0])).toBeLessThan(0.005)
    for (const each of samples.slice(-RATE / 50)) {
      expect(Math.abs(each)).toBeLessThan(0.005)
    }
    const loudness = loudnessOf(samples)
    const most = Math.max(...loudness)
    expect(Math.max(...loudness.slice(-5))).toBeLessThan(0.1 * most)
  })
})

describe("thunder", () => {
  const [near, far] = ["thunderclap", "rumble"].map(listenTo)

  it("cracks at once when it is near, and swells when it is far", () => {
    const loudestAt = (samples: readonly number[]) => {
      const loudness = loudnessOf(samples)
      return loudness.indexOf(Math.max(...loudness)) / 10
    }
    expect(loudestAt(near)).toBeLessThan(0.4)
    expect(loudestAt(far)).toBeGreaterThan(0.5)
  })

  it("is sharp when it is near, and only low when it is far", () => {
    expect(sharpnessOf(near)).toBeGreaterThan(8 * sharpnessOf(far))
  })
})
