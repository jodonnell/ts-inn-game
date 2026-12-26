/*
 * How the street feels, in numbers, as numbers.ts of the yard has them: times are in steps,
 * of which a second has 20, and all that is far is in units, of which a tile has 3200.
 */

const TILE = 3200

export const NIGHT = {
  /** Somebody notices who is so near, whichever way they look, */
  feels: 2.6 * TILE,
  /** who is so far before them, with nothing between, */
  sees: 6.5 * TILE,
  /** within so much of a turn to either side of where they look, */
  // A sixth
  wide: 680,
  /** and who shoots so near. */
  hears: 8.5 * TILE,
  /** They forget about who is further away than this, or hasn't been seen for so long. */
  loses: 13 * TILE,
  // 6 seconds
  forgets: 120,
  /** How fast they wander, in a step, and how often they think again. */
  wanders: 110,
  thinks: 60,

  /** How near something is to be searched, and how long that takes. */
  reach: 0.95 * TILE,
  // 2.5 seconds
  searches: 50,

  baker: {
    /** How long it takes to free them. */
    helped: 40,
    reach: 1.5 * TILE,
    speed: 690,
    flees: 900,
    radius: 900,
    /** They stay so near to who they follow, */
    near: 1.7 * TILE,
    /** duck when somebody who is after anybody is so near, */
    ducks: 5 * TILE,
    /** but get up again if they would be left so far behind. */
    left: 6.5 * TILE,
    /** After a scare nothing hurts them for so long. */
    spared: 50,
    /** So near to the door they come in too. */
    home: 7 * TILE,
  },

  /** Everybody has to be in the door for so long, */
  goesIn: 8,
  /** and for longer if they leave somebody behind. */
  leaves: 60,
  /** When all are down, for so long until they wake up in bed. */
  lost: 70,
} as const
