import { HOURS } from "@/src/shared/sim/hours"
import {
  MINUTES_PER_DAY,
  STEPS_PER_DAY,
  STEPS_PER_SECOND,
} from "@/src/shared/sim/pace"

/* When what happens in the town and its inn, in minutes after midnight. */

export const DAY = {
  /** From when one can go out, as one gets up, until when. */
  opens: HOURS.morning,
  closes: HOURS.lightens + MINUTES_PER_DAY,
  /** Whoever comes home later than that goes to bed. */
  midnight: 24 * 60,
  /** It is dark from then on. */
  evening: HOURS.night,
  /** It gets light, and all come home. It is before the day of the inn changes, at 4 AM. */
  dawn: HOURS.dawn + MINUTES_PER_DAY,
  /** From then on one is warned of it. */
  // 35 seconds before
  warns: 26 * 60 + 55,
  /** In the opening, who is at the front door waits for the other for so many steps. */
  // 25 seconds
  waits: 500,
  /** Whoever falls out there by day wakes up so many minutes later. */
  sleeps: 3 * 60,
  /** Who has a rest by day gets up then, */
  rests: 19 * 60 + 30,
  /** and so many times as fast it goes by. */
  restSteps: 40,
} as const

/** So many minutes of the inn's clock go by in a second, also on a stroll, where there is no inn. */
// 1.6
export const MINUTES_PER_SECOND =
  (MINUTES_PER_DAY * STEPS_PER_SECOND) / STEPS_PER_DAY
