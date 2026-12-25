/* What goes wrong on later days, by chance: see troubles.ts. */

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
    /** The rain, which is weaker than the storm of the first day: see weather.ts. */
    rain: {
      /** On so many days of a hundred it rains, */
      percent: 35,
      /** from one of these times on, in minutes after midnight, */
      // 10 AM to 2 PM. Most who come in do so from 10:30 AM to 6:30 PM.
      begins: { from: 10 * 60, to: 14 * 60 },
      /** and for so many minutes. */
      lasts: { from: 4 * 60, to: 8 * 60 },
      /** For how many of those it comes up, and goes down again. */
      // 28 seconds
      fades: 45,
      /** How strong it is in between, of the 1 that the storm is. */
      strength: 0.6,
    },
    /** The power that fails in it. It is back as somebody has seen to the fuse box. */
    powerCut: {
      /** It does on so many rainy days of a hundred, */
      percent: 40,
      /** so many minutes after it has begun to rain. */
      // Once it rains as hard as it will, and an hour at least before that is over
      after: { from: 60, to: 180 },
    },
    /** The roof that leaks in it, on a day on which the power doesn't fail: see leaks.ts. */
    roofLeaks: {
      /** It does on so many rainy days of a hundred, */
      percent: 35,
      /** from so many minutes after it has begun to rain, until that is over. */
      after: { from: 45, to: 90 },
    },
    /** The mouse that comes in by the front door. */
    mouse: {
      /** It does on so many days of a hundred, on none of which it rains, */
      percent: 20,
      /** at one of these times, in minutes after midnight. */
      // While guests are up, to see it
      comes: { from: 9 * 60, to: 18 * 60 },
    },
  },
}
