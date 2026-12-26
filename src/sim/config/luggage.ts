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
    /** What percent of their speed who has that, or pushes the cart, has left up stairs. */
    stairsPercent: 60,
    /** The cart that it can be pushed on: see cart.ts. */
    cart: {
      /** How wide and deep it is, */
      // 24 by 18 px
      size: { width: 2400, height: 1800 },
      /** how many pieces it holds, */
      holds: 4,
      /** how far who pushes it walks in a step, */
      // 96 px a second: slower than walking, but faster than with a suitcase
      speed: 480,
      /** and how far before them it stands as they let go of it. */
      // Three quarters of a tile
      ahead: 2400,
    },
    /** All of it within so many minutes of when a guest has settled in is soon. */
    // 75 seconds. Two pieces to the furthest room and back take about 50.
    soonWithin: 120,
    /** From then on they ask for it, and again every so many minutes. */
    // 37 seconds
    asksEvery: 60,
    /** After so many it is late, and costs them happiness. */
    // 3 minutes
    lateAfter: 300,
    /** So many minutes apart guests put away another piece in their room: see unpacking.ts. */
    // 6 seconds
    unpacksEvery: 10,
    /** On their last day guests ask for it to be brought down so long before they go, */
    // Nearly a minute
    asksBefore: 90,
    /** and wait for so long after that at most, though not past `checkOut.to`. */
    // 37 seconds
    waitsFor: 60,
  },
}
