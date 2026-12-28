/* How a round of it feels, in numbers. Times are in steps, of which a second has 20. */

const TILE = 3200

export const HUNT = {
  loot: 3,
  /** So near one takes a thing, by walking over it. */
  takes: 1.2 * TILE,
  /** Nobody hunts them before that, for both to find their feet. */
  starts: 400,
  /** So far from the walker who hunts them comes, at least. */
  comes: 22 * TILE,
  /** No tree grows so near to the walker. */
  grows: 3 * TILE,
  /** A phone is quiet for so long after one has rung. */
  phone: 400,
  /** With so few things left, who hunts is on edge for good. */
  edgy: 1,
} as const
