/* The junk cellar: see cellar.ts. */

export const CELLAR = {
  cellar: {
    /** On which day its door comes unstuck, counted from the first, which is 0. */
    // Saturday, on which the storm gets into Rooms 4 and 5
    opensOn: 1,
    /** Each kind of junk: how many steps one person takes to break a piece of it up. */
    junk: {
      // 6 seconds, a first one that is soon done
      chair: { workSteps: 120 },
      // 20 seconds, and the most in the way
      wardrobe: { workSteps: 400 },
      // 16 seconds
      bedframe: { workSteps: 320 },
    },
  },
}
