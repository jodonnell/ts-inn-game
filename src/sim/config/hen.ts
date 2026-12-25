/* The hen that walks in on some later days: see src/sim/hen.ts. Distances are in tiles. */

export const HEN = {
  hen: {
    /** How she gets about, by the rules of the mouse: see `mouse` in creatures.ts. */
    moves: {
      // 60 px a second and 150: a stroll, and a flap that who walks nearly keeps up with
      speed: 300,
      fleeSpeed: 750,
      frightTiles: 1.8,
      dodgeTiles: 1.5,
      runs: { from: 2, to: 6 },
      fleesTiles: 4,
      outTiles: { fromRoom: 5, fromElsewhere: 5 },
      // 1.5 to 5 seconds
      sits: { from: 30, to: 100 },
      // About half a second
      breath: { from: 6, to: 14 },
    },
    /** How far she strolls in one go, at most. */
    strollsTiles: 9,
    /** How many minutes there are from one egg to the next, at least: she sits down for it. */
    // 22 to 38 seconds
    lays: { from: 35, to: 60 },
    /** She lays no more while so many lie about. */
    mostEggs: 6,
    /** How large an egg is for who reaches for it. */
    eggTiles: 0.3,
    /** How near one is that somebody steps on. */
    slipTiles: 0.35,
    /** For how many steps they sit there then. */
    // 1.2 seconds
    downSteps: 24,
    /** What each whole one is worth at the front desk. */
    // All that she lays on a long day are worth about a guest's night in a poor room.
    worth: 3,
    /** At which minute of the day she goes home by herself, and how fast. */
    leavesAt: 18 * 60 + 30,
    homeSpeed: 400,
  },
}
