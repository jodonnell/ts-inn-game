export const OSTRANDERS = {
  /** What Neil and Carla Ostrander do to each other: see ostranders.ts. */
  ostranders: {
    /** Rooms are across from each other if their doors are at most so many tiles apart. */
    // Those of Rooms 2 and 3, and of 4 and 5, are 4 apart. The next are 13.
    acrossTiles: 6,
    /** When they quarrel through a wall, in minutes after midnight, */
    // From 8 PM, as players can go to bed, until they get up at 6
    quarrel: { from: 20 * 60, until: 6 * 60 },
    /** Once it has gone well for them they only talk, and no later than this: until 2 AM of that night. */
    softUntil: 26 * 60,
    /** and how many minutes it is from what one shouts to what the other does. */
    // 6 seconds: longer than it takes to say any of it
    every: 10,
    /** How likely each of that is to wake somebody asleep next door, in percent. */
    wakes: 20,
    /** How many minutes after both have settled in he rings for a towel, */
    ringsAfter: 20,
    /** and after he has got something she rings for the same. */
    enviesAfter: 30,
  },
}
