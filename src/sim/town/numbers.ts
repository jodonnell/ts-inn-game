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

  /** How near something is to be searched, */
  reach: 0.95 * TILE,
  /** and how long it takes to uncover what lies there, by how rare that is. */
  // From 0.7 to 2.6 seconds
  uncovers: { common: 14, uncommon: 22, rare: 34, odd: 52 },
  /** Who still walks as they open something stands still at the latest after so long. */
  settles: 8,

  /** What somebody has left out there the last time: see bags.ts. */
  bag: {
    reach: 1.5 * TILE,
    /** So near to who fell stood those who got them, */
    got: 7 * TILE,
    /** and so near to the bag they are about. */
    about: 2.25 * TILE,
  },

  /** Who is shut in knocks all night. That draws some of them, */
  knocks: {
    // Alone, and for two
    many: [3, 5],
    /** who stand no nearer than this and no further off, and wander so far. */
    ...{ near: 4.5 * TILE, far: 8.5 * TILE, wanders: 2 * TILE },
    /** Of a hundred, how many spit. */
    spits: 30,
  },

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

  /**
   * So far from the door somebody has to have been before it leads home: who comes out often
   * still holds the key that leads back in.
   */
  away: 4 * TILE,
  /** Everybody has to be in the door for so long, */
  goesIn: 8,
  /** and for longer if they leave somebody behind. */
  leaves: 60,
  /** When all are down, for so long until they wake up in bed. */
  lost: 70,
} as const
