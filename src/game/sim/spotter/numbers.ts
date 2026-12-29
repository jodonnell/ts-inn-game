/* How a round of it feels, in numbers. Times are in steps, of which a second has 20. */

const TILE = 3200

export const HUNT = {
  /** Whoever walks can be hit so often, less one, and still go on. */
  hearts: 2,
  /** For how long one can be outdoors, with the air in the diner bad or clean. It is a wide town. */
  // Four minutes, and six
  outdoors: { bad: 4800, clean: 7200 },
  /** When each of those who hunt comes, after the walker has gone out. With the last, all are on edge. */
  comes: { nose: 400, ears: 900, eyes: 1800 },
  /** On each later day all but the first come after so much of that. */
  sooner: 0.6,
  /** They prowl no further than this from the walker, or get closer: they have no better idea of it. */
  // Always more than one crossing
  about: 64 * TILE,
  /** So far from the walker they come, at least. */
  far: 22 * TILE,
  /** The walker may see so far: nothing nearer changes. */
  sight: 16 * TILE,
  shifts: {
    /** Not before that, */
    first: 480,
    /** only once the walker has been between the places for so long, */
    between: 24,
    /** and so long after the last time. */
    every: 840,
  },
  /** What the walker leaves behind for who smells: every so many steps, and for so long. */
  scent: {
    ...{ every: 10, lasts: 900 },
    /** So near to it who smells gets a whiff of it, */
    whiff: 6 * TILE,
    /** and once on the trail they find what goes on from it from so far. */
    follows: 15 * TILE,
    /** They leave the woods for what is so near, and no older than this. */
    ...{ bursts: 7 * TILE, fresh: 40 },
  },
  /** The drone draws who hears or sees it: from so near and so low, and again once it has moved so far. */
  bait: { heard: 12 * TILE, upTo: 400, moves: TILE / 2 },
  /** Whoever follows it knocks it down from so near. */
  hits: 1.6 * TILE,
  /** Who hunts is called again and again by what goes on sounding. */
  calls: 30,
} as const
