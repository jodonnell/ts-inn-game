/* What guests bring with them. */

export const LUGGAGE = {
  /** The luggage that players bring up to the rooms: see luggage.ts and bringing.ts. */
  luggage: {
    /** Nobody who comes before this day has any, counted from the first, which is 0. */
    // Enough goes wrong on the first
    fromDay: 1,
    /** How many pieces a guest has: any of these, as likely as another. */
    pieces: { from: 1, to: 4 },
    /** How likely it is for each of them that it is a big one, in percent. */
    bigPercent: 40,
    /** How wide and deep each is as it stands on a floor. */
    // 26 by 14 px, and 20 by 12
    sizes: {
      suitcase: { width: 2600, height: 1400 },
      holdall: { width: 2000, height: 1200 },
    },
    /** How far a player walks in a step with a big one, in place of `playerSpeed`. */
    // 80 px a second, two thirds as fast
    suitcaseSpeed: 400,
  },
}
