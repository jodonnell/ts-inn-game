/*
 * How the street feels, in numbers, as numbers.ts of the yard has them: times are in steps,
 * of which a second has 20, and all that is far is in units, of which a tile has 3200.
 */

const TILE = 3200

export const NIGHT = {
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

  pump: {
    reach: 1.2 * TILE,
    /** It runs for so long, and half of that while somebody holds it, */
    takes: 320,
    /** and is heard so far. */
    noise: 20 * TILE,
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
  clock: {
    /** So long one can be outdoors in a night, in all. */
    // A minute
    most: 1200,
    /** From then on it is said loudly. */
    // Ten seconds
    warns: 200,
  },
  /** Everybody has to be in the door for so long, */
  goesIn: 8,
  /** and for longer if they leave somebody behind. */
  leaves: 60,
  /** When all are down, for so long until they wake up in bed. */
  lost: 70,
} as const
