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
    /** The evening on which the hot water runs short: see hotWater.ts. */
    hotWater: {
      /** It does on so many days of a hundred, on none of which either of those comes, */
      percent: 12,
      /** from one of these times on, in minutes after midnight, */
      // Once most are back for the evening, and before players can go to bed
      begins: { from: 17 * 60 + 30, to: 18 * 60 + 30 },
      /** and for so many minutes. */
      // Nearly 2 minutes
      lasts: 180,
      /** So many can shower at once without it turning cold, */
      atOnce: 2,
      /** each for so many minutes. */
      // 19 seconds
      showers: 30,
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
  },
}
