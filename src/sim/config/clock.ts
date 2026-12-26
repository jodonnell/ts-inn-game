/* The clock of the inn, its days and nights. */

export const CLOCK = {
  /** The rules run in fixed steps, and all time is counted in them. */
  stepsPerSecond: 20,
  /**
   * When the day begins for guests, in minutes after midnight: after the last of
   * them go to bed, and before the first get up. Until then it is still the day
   * before to them.
   */
  // 4 AM, and 6 to 8 AM
  newDay: 4 * 60,
  /** When players sleep: see bedtime.ts. */
  // From 8 PM to 6 AM, which then takes 4 seconds
  bedtime: {
    /** From when they can go to bed, until `newDay`, in minutes after midnight, */
    from: 20 * 60,
    /** and when they get up. */
    wakeAt: 6 * 60,
    /** How many steps of the night go by in one, once everybody is in bed. */
    nightSteps: 100,
    /**
     * Whoever is still up falls asleep on the floor at this time, in minutes after midnight
     * of the day before, and is told so from another on: see onTheFloor.ts. Who has seen to
     * somebody in the night is left so many minutes to get back to bed.
     */
    falls: {
      ...{ warnsAt: 23 * 60, at: 24 * 60, rousedFor: 60 },
      /** How many steps they are seen to lie there before the report on the day comes. */
      // 3 seconds: they lie down in the first
      liesSteps: 60,
      /** Which share of the guests find a manager in the hallway or the lobby. */
      found: 0.5,
      /** What that moves their happiness by, for each night. */
      // Not with the other stars, as each of those has a character in save codes
      stars: -1,
    },
  },
  /** How many steps a day and night take. */
  // 15 minutes
  stepsPerDay: 18000,
  daysPerSeason: 31,
  /** When the game starts, in minutes after midnight. */
  // 5:32 AM on Spring 13, a Friday
  startMinute: 5 * 60 + 32,
  /** The day of the first season that the game starts on, from 1. */
  startDay: 13,
  /** When it starts to get dark and is light again, in minutes after midnight. */
  // 8 PM to 5 AM, with an hour to get dark and an hour to get light
  nightStart: 20 * 60,
  nightEnd: 5 * 60,
  /** How many minutes it takes to get dark, and then light. Above 0. */
  nightFade: 60,
}
