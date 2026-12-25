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
    /** The rain, which is weaker than the storm of the first day: see weather.ts. */
    rain: {
      /** For so many minutes. */
      lasts: { from: 4 * 60, to: 8 * 60 },
      /** For how many of those it comes up, and goes down again. */
      // 28 seconds
      fades: 45,
      /** How strong it is in between, of the 1 that the storm is. */
      strength: 0.6,
    },
  },
}
