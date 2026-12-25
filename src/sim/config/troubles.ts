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
  },
  /** The guest who won't leave: see wontLeave.ts. */
  wontLeave: {
    /** When they give in by themselves, in minutes after midnight. */
    until: 18 * 60,
    /** Every so many minutes they shout that they stay. */
    // 38 seconds
    shoutsEvery: 60,
    /** What they are paid to go, off their bill. Players say it: see src/ui/words. */
    // Half of what a night in most rooms costs
    pays: 25,
  },
}
