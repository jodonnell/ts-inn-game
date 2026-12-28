import { STEPS_PER_DAY, STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { NEW_DAY } from "@/src/shared/sim/weather"

/* The clock of the inn, its days and nights. */

export const CLOCK = {
  stepsPerSecond: STEPS_PER_SECOND,
  /**
   * When the day begins for guests, in minutes after midnight: after the last of
   * them go to bed, and before the first get up. Until then it is still the day
   * before to them.
   */
  // 4 AM, and 6 to 8 AM
  newDay: NEW_DAY,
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
     * of the day before, and is told so from another on: see onTheFloor.ts.
     */
    falls: {
      ...{ warnsAt: 23 * 60, at: 24 * 60 },
      /** How many steps they are seen to lie there before the report on the day comes. */
      // 3 seconds: they lie down in the first
      liesSteps: 60,
      /** Which share of the guests find a manager in the hallway or the lobby. */
      found: 0.5,
      /** What that moves their happiness by, for each night. */
      stars: -1,
    },
  },
  /** How many steps a day and night take. */
  stepsPerDay: STEPS_PER_DAY,
  daysPerSeason: 31,
  /** When the game starts, in minutes after midnight. */
  // 6 AM on Spring 13, a Friday, as players get up on any other day
  startMinute: 6 * 60,
  /** The day of the first season that the game starts on, from 1. */
  startDay: 13,
  /**
   * When it starts to get dark and is light again, in minutes after midnight, for how dark the
   * storm of the first day looks. All else goes by HOURS in src/shared.
   */
  // 8 PM to 5 AM, with an hour to get dark and an hour to get light
  nightStart: 20 * 60,
  nightEnd: 5 * 60,
  /** How many minutes it takes to get dark, and then light. Above 0. */
  nightFade: 60,
}
