/* The foam that comes out of the washer on some later days: see foam.ts. */

export const FOAM = {
  foam: {
    /** After how many steps there is one patch more, while the washer runs, and after it. */
    // 2.5 and 4.5 seconds. Alone one mops up a patch in two, walking there included.
    grows: { running: 50, stopped: 90 },
    /** How many patches there are at most. */
    // About half of the hallway
    most: 28,
    /** How many steps one person takes to stop the washer, and to mop up a patch. */
    // 2 and 1.5 seconds
    stopSteps: 40,
    mopSteps: 30,
    /** After how many steps the washer stops by itself, out of soap, */
    // 3 hours, nearly two minutes of play
    lasts: 2250,
    /** and how many after it was stopped the foam spreads no more, but goes, */
    // 2 hours
    thinsAfter: 1500,
    /** a patch after so many steps, the furthest first. */
    // 2 seconds
    thins: 40,
  },
}
