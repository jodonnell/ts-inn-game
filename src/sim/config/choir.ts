/* The choir that rehearses in the lobby on some later mornings: see choir.ts. */

export const CHOIR = {
  choir: {
    /** How many sing in it. */
    members: 5,
    /** They come in one after another, so many steps apart, */
    apartSteps: 14,
    /** walk so far in a step, */
    speed: 400,
    /** and go again by themselves after so many minutes. */
    // 80 seconds, with their way in
    stays: 130,
    /** How many steps there are between two lines of their song. */
    breathSteps: 12,
    /**
     * How likely each line of it is to wake each guest who sleeps, in percent, for every
     * one of them who sings it: with the door from the lobby to the hallway open, and shut.
     */
    wakes: { open: 3, shut: 1 },
  },
}
