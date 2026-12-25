/* The bell of the desk that sticks on some later days: see stuckBell.ts. */

export const BELL_STICKS = {
  stuckBell: {
    /** How many goes it takes to free it, */
    goes: 4,
    /** and for how many steps it has to be held still in each. */
    // 2.5 seconds
    goSteps: 50,
    /** After how many steps it comes loose by itself. */
    // 3 hours, nearly two minutes of play
    lasts: 2250,
  },
}
