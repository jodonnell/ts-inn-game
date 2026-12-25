/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  /** How much room each of the good things takes up on a floor: see goods.ts. */
  goodSize: { width: 1400, height: 1200 },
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
  /** The valuer whom the bank sends: see valuer.ts. */
  valuer: {
    /** How far he walks in a step, in place of `guestSpeed`. */
    speed: 340,
    /** For how many steps he gets his list ready, once he has said what he is there for. */
    // 30 seconds
    waitSteps: 600,
    /** For how many he looks at each place, from so many tiles away. */
    // 5 seconds
    stopSteps: 100,
    nearTiles: 1.2,
    /** From how many tiles away he sees a good thing in the same room. */
    seesTiles: 3,
    /** For how many steps he comes along with who shows him round. */
    // 20 seconds
    shownSteps: 400,
    /** After how many minutes he has no more time, and by when he is gone in any case. */
    stays: 4 * 60,
    goneAfter: 6 * 60,
    /** How much each thing on his list adds to the mortgage of that day. */
    perGood: 10,
  },
}
