/* The bell of the desk that sticks on some later days: see stuckBell.ts. */

export const BELL_STICKS = {
  stuckBell: {
    /** How many goes it takes to free it, */
    goes: 5,
    /** and for how many steps it has to be held still in each. */
    // 3 seconds
    goSteps: 60,
    /** After how many steps it comes loose by itself. */
    // 3 hours, nearly two minutes of play
    lasts: 2250,
    /** How it rings meanwhile: see ringing.ts. */
    // Every 3 seconds, which is as much as anybody wants to hear of it
    rings: { every: 60, dings: 1, apart: 0 },
    /** How loud it does after the first time, as a share of that. */
    softly: 0.35,
    /** How near guests hear it, and through how many shut doors at most. */
    // Anywhere in the hallway, and in a room off it only while a door is open
    heard: { tiles: 60, shutDoors: 1 },
    /** After how many steps of hearing it, in all, it costs them happiness: each time. */
    // 25 and 75 seconds
    annoysAfter: [500, 1500],
    /** How many steps after it stuck the first shouts about it, and then every so many. */
    // 5 and 9 seconds
    firstShout: 100,
    shoutEvery: 180,
    /** Who comes down to ask for something meanwhile: see stuckBellAsks.ts. */
    asks: {
      /** The first sets off so many steps after it stuck, and then one every so many, */
      // 1 and 8 seconds, as few are in by day
      first: 20,
      every: 160,
      /** but no more than this at once. */
      most: 2,
      /** For how many minutes each waits at the desk for an answer. */
      // 38 seconds
      waits: 60,
    },
  },
}
