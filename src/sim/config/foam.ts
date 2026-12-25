/* The foam that comes out of the washer on some later days: see foam.ts. */

export const FOAM = {
  foam: {
    /** After how many steps there is one patch more, while the washer runs, and after it. */
    // 2.5 and 6 seconds. Alone one mops up a patch in less than 2, walking there included.
    grows: { running: 50, stopped: 120 },
    /** How many patches there are at most. */
    // The closet, and a third of the hallway or so
    most: 24,
    /** How many steps one person takes to stop the washer, and to mop up a patch. */
    // 2 seconds and 1
    stopSteps: 40,
    mopSteps: 20,
    /** After how many steps the washer stops by itself, out of soap, */
    // Nearly two and a half hours, a minute and a half of play
    lasts: 1800,
    /** and how many after it was stopped the foam spreads no more, but goes, */
    // As long. Alone one is done with it in a minute.
    thinsAfter: 1800,
    /** a patch after so many steps, the furthest first. */
    // 2 seconds
    thins: 40,
  },
}
