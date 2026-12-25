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
  /** How somebody gets about who walks in their sleep: see sleepwalking.ts. */
  sleepwalk: {
    /** How far they walk in a step, in place of `guestSpeed`. */
    // 60 px a second, half of what a player walks
    speed: 300,
    /** From how near they follow a player, and how near they keep to them, in tiles. */
    followTiles: 3,
    besideTiles: 1,
    /** From how near they find their own door, if it is open and somebody is beside them. */
    homeTiles: 2.5,
    /** From how near it wakes them if a player runs, or shuts a door. */
    hearTiles: 4,
    /** How many steps it takes them to open a door that is shut, */
    // 10 seconds: a player gets there from their bed in about 20 after they got up
    trySteps: 200,
    /** how many they lie in a bed until they are found there, */
    // 3 seconds
    lieSteps: 60,
    /** and how many they look around for once they are awake. */
    wakeSteps: 50,
    /** How many steps there are from one thing they mumble to the next. */
    mumbleEvery: 100,
  },
}
