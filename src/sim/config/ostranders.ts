import type { PersonalityId, PurposeId, TraitId } from "./guests"

/* Guests who have a name, and the two among them who were married to each other. */

/** What somebody with a name is always like, whenever they come. */
export type NamedGuest = Readonly<{
  /** One that nobody without a name has: after those counted in `arrivals.looks`. */
  look: number
  personality: PersonalityId
  trait: TraitId
  purpose: PurposeId
  /** For how many nights they stay. */
  nights: number
}>

export type NameId = "neil" | "carla"

const NAMED: Readonly<Record<NameId, NamedGuest>> = {
  neil: {
    ...{ look: 9, personality: "ordinary", trait: "ordinary" },
    ...{ purpose: "vacation", nights: 1 },
  },
  carla: {
    ...{ look: 10, personality: "hurried", trait: "ordinary" },
    ...{ purpose: "vacation", nights: 1 },
  },
}

export const OSTRANDERS = {
  /** Guests with a name: see named.ts. */
  named: NAMED,
  /** What Neil and Carla Ostrander do to each other: see ostranders.ts. */
  ostranders: {
    /** Rooms are across from each other if their doors are at most so many tiles apart. */
    // Those of Rooms 2 and 3, and of 4 and 5, are 4 apart. The next are 13.
    acrossTiles: 6,
    /** When they quarrel through a wall, in minutes after midnight, */
    // From 8 PM, as players can go to bed, until they get up at 6
    quarrel: { from: 20 * 60, until: 6 * 60 },
    /** and how many minutes it is from what one shouts to what the other does. */
    // 6 seconds: longer than it takes to say any of it
    every: 10,
    /** How likely each of that is to wake somebody asleep next door, in percent. */
    wakes: 20,
    /** How many minutes after both have settled in he rings for a towel, */
    ringsAfter: 20,
    /** and after he has got something she rings for the same. */
    enviesAfter: 30,
  },
}
