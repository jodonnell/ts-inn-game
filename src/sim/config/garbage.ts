/* The big bin in the street, and the truck that empties it: see garbage.ts. */

export const GARBAGE = {
  garbage: {
    /** On days before this one, counted from the first, which is 0, a bag is simply gone. */
    // Sunday, as for all else that goes wrong on later days
    fromDay: 2,
    /** How many bags the big bin holds. */
    // More than the big can, which is to be emptied into it in one go
    binHolds: 10,
  },
}
