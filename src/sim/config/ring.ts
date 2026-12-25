/* The wedding ring that goes down a drain on some later days: see ring.ts. */

export const RING = {
  ring: {
    /** Nobody loses one from this time on, in minutes after midnight. */
    // 6 PM, for it to be over by bedtime
    until: 18 * 60,
    /** How many steps one person plunges until it comes up, */
    // 5 seconds
    workSteps: 100,
    /** for how many it is there to be caught, */
    // 1.2 seconds: time to let go and press again, also over a slow connection
    upSteps: 24,
    /** and how much of the work is still done once it has slipped back. */
    slipsTo: 60,
    /** After how many minutes it is gone for good. */
    // Not quite 2 minutes of play
    goneAfter: 180,
    /** How many steps are between one cry for help and the next. */
    // 8 seconds
    criesEvery: 160,
    /** What its guest pays on top for it, once they check out. */
    tip: 25,
  },
}
