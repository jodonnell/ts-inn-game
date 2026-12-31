/*
 * How far something is on its way from one thing to another, as shares from 0 to 1.
 */

/** The number this far of the way from one to another. */
export const lerp = (from: number, to: number, share: number) =>
  from + (to - from) * share
