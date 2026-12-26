import type { TimeRange } from "@/src/shared/sim/pace"

/*
 * Seeded random numbers (mulberry32). The generator is one whole number kept in
 * the game state: each draw returns its value and the number to keep next.
 * Whole-number arithmetic gives the same sequence in every browser.
 */

const RANGE = 2 ** 32

/** The generator's first state. The seed is a whole number: fractions are dropped. */
export const seedRandom = (seed: number): number => seed >>> 0

/** The first state for something that is drawn by a name, the same every time (FNV-1a). */
export const seedOf = (name: string): number =>
  [...name].reduce(
    (seed, letter) => Math.imul(seed ^ letter.charCodeAt(0), 0x01000193) >>> 0,
    0x811c9dc5,
  )

/** Draws a whole number from 0 to just below `max`. */
export const randomBelow = (
  random: number,
  max: number,
): { value: number; random: number } => {
  if (!Number.isInteger(max) || max < 1 || max > RANGE) {
    throw new RangeError(`Can't draw a whole number below ${max}`)
  }
  const next = (random + 0x6d2b79f5) >>> 0
  let bits = Math.imul(next ^ (next >>> 15), next | 1)
  bits ^= bits + Math.imul(bits ^ (bits >>> 7), bits | 61)
  const drawn = (bits ^ (bits >>> 14)) >>> 0
  return { value: Math.floor((drawn / RANGE) * max), random: next }
}

/**
 * Deals so many out of these, in an order that is drawn. None comes a second time
 * before each has come once.
 */
export const deal = <T>(
  all: readonly T[],
  count: number,
  drawnBefore: number,
): Readonly<{ dealt: readonly T[]; random: number }> => {
  let random = drawnBefore
  const dealt: T[] = []
  let left: T[] = []
  while (dealt.length < count) {
    if (left.length === 0) left = [...all]
    const drawn = randomBelow(random, left.length)
    random = drawn.random
    dealt.push(...left.splice(drawn.value, 1))
  }
  return { dealt, random }
}

/** Draws a whole number from a range, such as a time. */
export const numberIn = (
  { from, to }: TimeRange,
  random: number,
): { value: number; random: number } => {
  const drawn = randomBelow(random, to - from)
  return { value: from + drawn.value, random: drawn.random }
}

/**
 * Random numbers from 0 to 1 that are the same every time, for how things are laid out or
 * drawn. What happens in a game is never drawn with it, as no state keeps it.
 */
export const randomFrom = (seed: number) => {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 0x100000000
  }
}
