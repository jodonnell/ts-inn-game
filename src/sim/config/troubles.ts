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
    /** The room that somebody has reserved: see reservation.ts. */
    reservation: {
      /** At this time somebody else offers more for it, in minutes after midnight, */
      bidsAt: 14 * 60,
      /** and at this one whoever has reserved it comes, */
      comesAt: 17 * 60,
      /** for so many nights. Who offers more wants the one, */
      nights: 3,
      /** and pays so much of the price for it, in percent. */
      // Less than those nights bring in, if whoever has reserved them can't be put elsewhere
      bidsPercent: 200,
    },
  },
}
