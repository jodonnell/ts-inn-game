import { describe, expect, it } from "vitest"
import { randomBelow, seedRandom } from "@/src/shared/sim/random"

/** The first numbers below `max` that a seed gives. */
const draw = (seed: number, max: number, count: number) => {
  const values: number[] = []
  let random = seedRandom(seed)
  for (let i = 0; i < count; i += 1) {
    const next = randomBelow(random, max)
    values.push(next.value)
    random = next.random
  }
  return values
}

describe("random numbers", () => {
  it("gives the mulberry32 sequence of its seed", () => {
    expect(draw(1, 2 ** 32, 3)).toEqual([2693262067, 11749833, 2265367787])
  })

  it("gives the same numbers again for a seed, and others for another", () => {
    expect(draw(7, 100, 20)).toEqual(draw(7, 100, 20))
    expect(draw(7, 100, 20)).not.toEqual(draw(8, 100, 20))
  })

  it("spreads its numbers evenly from zero to just below the limit", () => {
    const counts = [0, 0, 0, 0, 0, 0]
    for (const value of draw(3, 6, 6000)) counts[value] += 1
    expect(counts).toHaveLength(6)
    for (const count of counts) expect(Math.abs(count - 1000)).toBeLessThan(150)
  })

  it("keeps its state a whole number that fits in 32 bits", () => {
    for (const seed of [0, -1, 1.5, 2 ** 40 + 3, NaN, Infinity]) {
      for (const state of [
        seedRandom(seed),
        randomBelow(seedRandom(seed), 2).random,
      ]) {
        expect(state).toBe(state >>> 0)
      }
    }
  })

  it.each([0, -1, 1.5, NaN, 2 ** 32 + 1])("refuses a limit of %s", (max) => {
    expect(() => randomBelow(1, max)).toThrow(RangeError)
  })
})
