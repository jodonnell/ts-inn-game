/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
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
    /** The goose that comes back, if the front door is left open: see gooseReturns.ts. */
    goose: {
      /** It comes in once the front door has stood open for so many minutes. */
      // 38 seconds
      comesAfter: 60,
      /** Meanwhile it honks every so many minutes, */
      // 7.5 seconds
      honksEvery: 12,
      /** and after so many a player says what to do about it. */
      // 16 seconds, which leaves 22 to get there
      warnsAfter: 25,
      /** It leaves by itself so many minutes after it has come in, or in the evening. */
      // 2 minutes
      stays: 3 * 60,
    },
    /** The mouse that comes at night to a guest with rubbish: see rubbishMouse.ts. */
    rubbishMouse: {
      /**
       * It comes at one of these times, in minutes after the midnight that the day began
       * with.
       */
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
