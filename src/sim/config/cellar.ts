/* The junk cellar: see cellar.ts. */

export const CELLAR = {
  cellar: {
    /** On which day its door comes unstuck, counted from the first, which is 0. */
    // Saturday, on which the storm gets into Rooms 4 and 5
    opensOn: 1,
    /** After how many steps each time a blow lands on junk that is worked on, to see and hear. */
    hitEvery: 14,
    /**
     * Each kind of junk: how many steps one person takes to break a piece of it up, and how
     * much wood and metal is left of it.
     */
    junk: {
      // 6 seconds, a first one that is soon done
      chair: { workSteps: 120, wood: 1, metal: 0 },
      // 20 seconds, and the most in the way
      wardrobe: { workSteps: 400, wood: 4, metal: 0 },
      // 16 seconds
      bedframe: { workSteps: 320, wood: 2, metal: 2 },
    },
    /**
     * What the repair of the first room that the storm has closed takes besides money, and
     * that of the second: see repairs.ts.
     */
    // With what is left over to sell, that is all that there is.
    repairs: [
      { wood: 12, metal: 2 },
      { wood: 24, metal: 6 },
    ],
    /** What the shop pays: a dollar for so much wood, and so much for each metal. */
    // Poor pay: a guest is always worth more
    sells: { woodFor1: 2, metalPays: 1 },
  },
}
