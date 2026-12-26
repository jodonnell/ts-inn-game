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

/** How much of a sound is at each of these many hertz: every 5th, up to 6000. */
const spectrumOf = (samples: readonly number[]) =>
  Array.from({ length: 1191 }, (_, i) => {
    const hertz = 50 + 5 * i
    // Goertzel's way to ask for a single frequency
    const turn = 2 * Math.cos((2 * Math.PI * hertz) / RATE)
    let [one, two] = [0, 0]
    for (const each of samples) [one, two] = [each + turn * one - two, one]
    return { hertz, power: one ** 2 + two ** 2 - turn * one * two }
  })
const powerOf = (spectrum: ReturnType<typeof spectrumOf>) =>
  spectrum.reduce((sum, { power }) => sum + power, 0)
/** The share of a sound within a semitone of one pitch, where that is most: 1 is a beep. */
export const beepOf = (samples: readonly number[]) => {
  const spectrum = spectrumOf(samples)
  const most = spectrum.map(({ hertz: middle }) =>
    powerOf(
      spectrum.filter(
        ({ hertz }) => Math.abs(hertz - middle) <= Math.max(5, 0.06 * middle),
      ),
    ),
  )
  return Math.max(...most) / powerOf(spectrum)
}
/** How high it sounds, in hertz: the middle of all that is in it. */
export const heightOf = (samples: readonly number[]) => {
  const spectrum = spectrumOf(samples)
  const sum = spectrum.reduce((all, each) => all + each.hertz * each.power, 0)
  return sum / powerOf(spectrum)
}
