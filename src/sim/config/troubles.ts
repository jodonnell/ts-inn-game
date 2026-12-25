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
    /** Two guests who aren't speaking to each other: see notSpeaking.ts. */
    notSpeaking: {
      /** They fall out as soon as two can come down within so many minutes of when it begins. */
      // In a small inn most may be out until the afternoon.
      waits: 7 * 60,
      /** For how many minutes it goes on at most, and for how many both must have time. */
      // 2 and a half minutes, and one and a quarter: a message takes about 20 seconds
      lasts: 4 * 60,
      atLeast: 2 * 60,
      /** How many more right messages than wrong ones have them make up, */
      closeAt: 3,
      /** and how many more wrong ones have them give up, below zero. */
      coldAt: -2,
      /** How many steps apart they call for a player. */
      // 12 seconds
      callEvery: 240,
      /** For how many minutes they stay in their seats after it. */
      // 6 seconds
      staysAfter: 10,
    },
  },
}
