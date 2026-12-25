/* The choir that rehearses in the lobby on some later mornings: see choir.ts. */

export const CHOIR = {
  choir: {
    /** It comes on so many days of a hundred, on none of which anything else goes wrong, */
    percent: 12,
    /** at one of these times, in minutes after midnight. */
    // Once players are up at 6 AM, and while most guests still sleep
    comes: { from: 6 * 60 + 15, to: 6 * 60 + 50 },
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
    /** Who has been asked to keep it down is quiet for so many steps. */
    // 12 seconds
    quietSteps: 240,
    /** They come after who asked them, up to so near, and lose them so far away, in tiles. */
    follows: { near: 1.2, loses: 6 },
    /** If it has woken so many guests at most, there is a tip. */
    mostWoken: 1,
    tip: 40,
  },
}
