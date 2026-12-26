/*
 * Chance in the yard. It follows from what it is for and when, and nothing of it is kept: so
 * whatever one player does changes nobody else's luck, and a window that works out ahead what
 * will be is right about that too.
 */

/** A whole number from 0 to just below `below`, by the yard's seed and these. */
export const chance = (
  seed: number,
  what: string,
  when: number,
  below: number,
): number => {
  let bits = (seed ^ Math.imul(when + 1, 0x9e3779b1)) >>> 0
  for (let i = 0; i < what.length; i += 1)
    bits = Math.imul(bits ^ what.charCodeAt(i), 0x01000193) >>> 0
  bits = Math.imul(bits ^ (bits >>> 15), 0x85ebca6b)
  bits = Math.imul(bits ^ (bits >>> 13), 0xc2b2ae35)
  return Math.floor((((bits ^ (bits >>> 16)) >>> 0) / 2 ** 32) * below)
}
