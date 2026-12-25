/* What goes wrong on later days, by chance: see troubles.ts. */

export const TROUBLES = {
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
    /** The mouse that comes in by the front door. */
    mouse: {
      /** It does on so many days of a hundred, on none of which it rains, */
      percent: 20,
      /** at one of these times, in minutes after midnight. */
      // While guests are up, to see it
      comes: { from: 9 * 60, to: 18 * 60 },
    },
    /** The guest who is locked in: see `lockedIn` below. */
    lockedIn: {
      /** One is on so many days of a hundred, on which nothing else goes wrong, */
      percent: 15,
      /** at one of these times, in minutes after midnight, */
      comes: { from: 9 * 60, to: 15 * 60 },
      /** or later, as soon as it can happen to anybody, but before this. */
      // So that they are out by 9 PM
      atLatest: 17 * 60,
    },
  },
  /** A guest who is locked in their bathroom: see lockedIn.ts. */
  lockedIn: {
    /** After so many minutes the door gives way by itself. */
    // Two and a half minutes
    givesWayAfter: 240,
    /** How big each of the old keys is on a floor: see oldKeys.ts. */
    keySize: { width: 3200, height: 1600 },
    /** For how many steps one that doesn't fit is stuck in the lock. */
    // 4 seconds
    stuckSteps: 80,
    /**
     * How they shout: from so many minutes on, with so many steps from the end of one
     * line to the next. It gets worse.
     */
    // 8 seconds apart, then 5 seconds from the 38th on, and then 3 from the 75th on
    moods: {
      calm: { from: 0, every: 160 },
      cross: { from: 60, every: 100 },
      wild: { from: 120, every: 60 },
    },
    /** Within how many minutes they are to be out for them to be pleased, */
    // 47 seconds
    soonWithin: 75,
    /** and after how many it costs them some happiness. */
    // 94 seconds
    costsAfter: 150,
  },
}
