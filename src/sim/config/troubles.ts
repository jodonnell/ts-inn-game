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
    /** The mouse that comes at night to a guest with rubbish: see rubbishMouse.ts. */
    rubbishMouse: {
      /** It does on so many days of a hundred on which nothing else goes wrong, */
      percent: 12,
      /** at one of these times, in minutes after the midnight that the day began with. */
      // 2 to 3:30 AM of the night after it, once everybody sleeps
      comes: { from: 26 * 60, to: 27 * 60 + 30 },
      /**
       * In the evening before, that guest hears it rustle: from this time on, in minutes
       * after midnight, and every so many minutes.
       */
      // Every 28 seconds
      rustles: { from: 19 * 60, every: 45 },
      /**
       * In the morning its guest bursts out as a player passes, from one of these times
       * on, and at the other by themselves, in minutes after midnight.
       */
      bursts: { from: 6 * 60 + 30, by: 8 * 60 + 30 },
    },
  },
}
