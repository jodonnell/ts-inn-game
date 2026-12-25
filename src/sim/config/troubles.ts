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
    /** The evening on which it freezes: see cold.ts. */
    cold: {
      /** It does on so many days of a hundred, on none of which anything else goes wrong, */
      percent: 15,
      /** from one of these times on, in minutes after midnight, */
      begins: { from: 15 * 60, to: 16 * 60 },
      /** and for so many minutes. */
      // 3 minutes of play, until about when players may go to bed
      lasts: 5 * 60,
      /** The fire is low at the latest so many minutes after it begins, */
      firstLow: 20,
      /** and from then on burns for only so many once somebody has put wood on it. */
      // 47 seconds
      fireLasts: 75,
      /** Who sits in the lobby goes up again so long after it is low, */
      leaveAfter: 15,
      /** and each guest who is up in the inn minds it after so long, once a stay. */
      // 55 seconds
      mindsAfter: 90,
      /** While it is low, somebody rings for a towel every so many minutes, */
      // 19 seconds
      callEvery: 30,
      /** and the same one again after so many, */
      apart: 45,
      /** and every so many one of them shouts about it. While it is good, one says so. */
      shoutEvery: 25,
      praiseEvery: 40,
    },
  },
}
