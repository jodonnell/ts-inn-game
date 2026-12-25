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
    /** The train that all who leave on a day take: see train.ts. */
    train: {
      /** There is one on a day on which at least so many leave. */
      atLeast: 2,
      /** By when all of them are in line at the desk, in minutes after midnight, */
      linesUp: 8 * 60 + 50,
      /** each so many minutes before it, less what doors and others on the way take, */
      early: { from: 5, to: 10 },
      /** and until when they wait. */
      // 25 minutes are 16 seconds
      leaves: 9 * 60 + 15,
      /** How far they run in a step, in place of `guestSpeed`. */
      speed: 700,
    },
    /** The clocks, which have gone back in the night: see clocksBack.ts. */
    clocks: {
      /** They have by so many minutes, by which half of the guests are early for all they do. */
      minutes: 60,
      /** By then all have noticed by themselves, in minutes after midnight. */
      foundOutAt: 10 * 60,
      /** How many steps there are from one thing they wonder about it to the next. */
      // 8 seconds
      claimsEvery: 160,
    },
  },
}
