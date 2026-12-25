/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  /** The roof that leaks in the rain of some of them, and the buckets: see leaks.ts. */
  leaks: {
    /** Over how many beds, and in how many places in the hallway and the lobby it does, */
    over: { beds: 2, hallway: 2, lobby: 1 },
    /** how many tiles apart at least those of a kind are, */
    apartTiles: 6,
    /** and how many minutes after the one before each of them begins. */
    // 9 seconds
    every: 15,
    /** How many steps it drips before there is a puddle, or the bed is soaked, */
    // 10 seconds
    spillSteps: 200,
    /** and how many puddles there can be around one leak. */
    mostPuddles: 5,
    /** How many buckets there are. Fewer than leaks. */
    buckets: 3,
    /** For how many steps one catches what drips before it is full, */
    // 45 seconds
    holds: 900,
    /** and how wide and deep it is. */
    bucketSize: { width: 1800, height: 1600 },
  },
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    // Sunday. On Saturday the children leave, two rooms close and everybody checks out.
    fromDay: 2,
    /**
     * On so many days of a hundred something goes wrong, from the first of them on. With
     * each day after it that `rises`, up to the `most` it can be.
     */
    some: { first: 55, rises: 5, most: 90 },
    /** And on so many of those days a second thing does, if there is one that fits. */
    two: { first: 30, rises: 5, most: 60 },
  },
  /** The toilets that erupt one after the other: see geyser.ts. */
  geyser: {
    /** How many steps one person plunges a toilet that erupts, */
    // 7 seconds
    plungeSteps: 140,
    /** and one that only gurgles yet. */
    soothSteps: 60,
    /** How many steps after one has erupted the next does, */
    // 35 seconds: from the lobby to the far end of the hallway takes about 12
    spreadSteps: 700,
    /** and for how many of those it gurgles before. */
    gurgleSteps: 240,
    /** After how many steps it is over by itself. */
    // 2.5 minutes, or 4 hours of the game
    lastsSteps: 3000,
    /** After how many steps the first puddle of one is in the hallway, and then every so many, */
    // One person who mops keeps up with two or three of them
    firstPuddle: 100,
    puddleEvery: 160,
    /** up to so many of all of them. */
    mostPuddles: 30,
    /** How many steps it takes each of them to dry, one after another, once it is over. */
    driesEvery: 120,
    /** How many steps are between one shout of a guest about it and the next. */
    shoutEvery: 130,
    /** From how many puddles on, within so many tiles, guests mind them. */
    mindsFrom: 5,
    mindsTiles: 3.5,
  },
  /** The evening on which the hot water runs short: see hotWater.ts. */
  hotWater: {
    /** For how many minutes it does. */
    // Nearly 2 minutes
    lasts: 180,
    /** So many can shower at once without it turning cold, */
    atOnce: 2,
    /** each for so many minutes. */
    // 28 seconds
    showers: 45,
    /** Who asks goes without an answer after so many, or after being told to wait, */
    // 28 seconds
    patience: 45,
    /** and asks out loud after so many each time. */
    asksEvery: 10,
    /** Nobody comes out to ask any more so many minutes before it is over. */
    lastCall: 60,
    /** Whom it has turned cold on stand there complaining for so many. */
    // 10 seconds
    gripes: 16,
  },
}
