/* What time and places are counted in, whatever is played. */

/** The rules run in fixed steps, and all time is counted in them. */
export const STEPS_PER_SECOND = 20

/** Places and sizes are in whole units. */
// 100 to a px, and 32 px to a tile
export const UNITS_PER_TILE = 3200

export const MINUTES_PER_DAY = 24 * 60

/** From one time to just before another, or from so many minutes to so many. */
export type TimeRange = Readonly<{ from: number; to: number }>

/** So many steps the clock of the inn takes for a day and a night. */
// 15 minutes
export const STEPS_PER_DAY = 18_000
