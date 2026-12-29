/* How a round of it feels, in numbers. Times are in steps, of which a second has 20. */

const TILE = 3200

export const HUNT = {
  loot: 3,
  /** Whoever walks can be hit so often, less one, and still go on. */
  hearts: 2,
  /** So near one takes a thing, by walking over it. */
  takes: 1.2 * TILE,
  /** Nobody hunts them before that, for both to find their feet. */
  starts: 400,
  /** So far from the walker who hunts them comes, at least. */
  comes: 22 * TILE,
  /** With so few things left, who hunts is on edge for good. */
  edgy: 1,
  /** The walker may see so far: nothing nearer changes. */
  sight: 16 * TILE,
  shifts: {
    /** Not before that, */
    first: 240,
    /** only once the walker has been between the places for so long, */
    between: 24,
    /** and so long after the last time. */
    every: 420,
  },
  /** Who hunts is called again and again by what goes on sounding. */
  calls: 30,
} as const
