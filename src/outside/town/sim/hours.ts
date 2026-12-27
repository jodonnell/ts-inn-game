/* When what happens in the town and its inn, in minutes after midnight. */

export const DAY = {
  /** From when one can go out, until when. Before, there is nobody to be found out there. */
  opens: 20 * 60,
  closes: 26 * 60,
  /** It gets light, and all come home. It is before the day of the inn changes, at 4 AM. */
  dawn: 27 * 60 + 50,
  /** From then on one is warned of it. */
  // 35 seconds before
  warns: 26 * 60 + 55,
  /** For so many steps who is at the front door waits for the other. */
  // 25 seconds
  waits: 500,
  /** Who has a rest by day gets up then, */
  rests: 19 * 60 + 30,
  /** and so many times as fast it goes by. */
  restSteps: 40,
} as const

/** So many minutes of the inn's clock go by in a second, also on a stroll, where there is no inn. */
// A day in a quarter of an hour
export const MINUTES_PER_SECOND = 1.6
