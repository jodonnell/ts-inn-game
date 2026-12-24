/*
 * How somebody rings the bell of the desk who has lost patience: a few dings in a row,
 * and again after a while, over and over.
 */

export type Ringing = Readonly<{
  /** So many steps from the first ding of a burst to that of the next. */
  every: number
  /** How many there are in each, and how many steps apart. */
  dings: number
  apart: number
}>

/** How often they have rung so many steps after they began, below 0 before that. */
export const ringsBy = (
  steps: number,
  { every, dings, apart }: Ringing,
): number =>
  Array.from({ length: dings }, (_, i) =>
    Math.max(0, Math.floor((steps - i * apart) / every) + 1),
  ).reduce((sum, count) => sum + count, 0)
