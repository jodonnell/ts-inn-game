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
  /** The guest who can't be found as their taxi comes: see vanished.ts. */
  vanished: {
    /** They vanish up to so many minutes later, if nobody can unseen at first. */
    atLatest: 60,
    /** The taxi waits for so many minutes. */
    // 77 seconds: to the far end of the hallway and back, with a look into most rooms
    waits: 120,
    /** Who misses it stays for so many more. */
    staysOn: 60,
    /** They mumble in their sleep every so many steps. */
    // 6 seconds
    mumblesEvery: 120,
  },
  /** The plumber whom nobody has called: see plumber.ts. */
  plumber: {
    /** He is a real one so many times of a hundred. */
    realPercent: 25,
    /** Let to work, or left to himself, he goes to so many toilets, */
    toilets: 3,
    /** and works on each for so many steps. */
    // 9 seconds
    workSteps: 180,
    /** For how many days no toilet is blocked by itself after a real one, with his own. */
    soundFor: 7,
  },
}
