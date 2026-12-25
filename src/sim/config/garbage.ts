/* The big bin in the street, and the truck that empties it: see garbage.ts. */

export const GARBAGE = {
  garbage: {
    /** On days before this one, counted from the first, which is 0, a bag is simply gone. */
    // Sunday. The truck has days of its own, whatever goes wrong on others.
    fromDay: 2,
    /** How many bags the big bin holds. */
    // More than the big can, which is to be emptied into it in one go
    binHolds: 10,
    /** On which days the truck comes to empty it, */
    // First on the second later day, and then after three days or four
    comesOn: ["monday", "thursday"],
    /** and when, in minutes after midnight. */
    // 8 AM: 75 seconds of play after players get up
    comesAt: 8 * 60,
  },
}
