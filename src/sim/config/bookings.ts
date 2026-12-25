import type { PersonalityId, PurposeId, TraitId } from "./guests"
import type { TimeRange } from "./ranges"

/* Who phones for a room for the next day, and what they are like. */

/** Everybody who may phone: see bookings.ts. */
export type CallerId = "planner" | "henParty" | "fussy" | "thermos"

/** What is so of one of them, whoever it is on that day. */
export type Caller = Readonly<{
  /** What they pay for a night, in percent of the price of the room. */
  pays: number
  /** For how many nights they come. */
  nights: number
  /** What they are like, where it is always the same. All else is drawn as for anybody. */
  nature?: Readonly<{
    personality?: PersonalityId
    trait?: TraitId
    purpose?: PurposeId
  }>
  /**
   * There are several who come home singing: how likely that wakes who sleeps behind a
   * door they pass, in percent, in place of `wakes` in talk.ts. They say good night in
   * front of their own as well, for all to hear whose doors are within so many tiles.
   */
  sings?: Readonly<{
    wakes: Readonly<{ loudly: number; softly: number }>
    doorTiles: number
  }>
  /** How many times as much as others they mind each thing that they do: see stays.ts. */
  minds?: number
  /**
   * They have something with them that takes all the coffee there is in the machine, and
   * want more of it as soon as anybody ever does: see coffee.ts.
   */
  fillsUp?: true
  /** How many things and patches of mud lie on the floor of their room once they go. */
  leaves?: Readonly<{ strewn: TimeRange; mud: TimeRange }>
}>

const CALLERS: Readonly<Record<CallerId, Caller>> = {
  // Nothing is wrong with them.
  planner: {
    ...{ pays: 120, nights: 1 },
    nature: { personality: "easygoing", trait: "earlyBird", purpose: "rest" },
  },
  // Three in one room. They are out from 8 or 10 PM to 1 or 3 AM.
  henParty: {
    ...{ pays: 300, nights: 1 },
    nature: {
      ...{ personality: "easygoing", trait: "partyAnimal", purpose: "party" },
    },
    // Twice as likely and more. Each room has one or two whose doors are so near.
    sings: { wakes: { loudly: 85, softly: 30 }, doorTiles: 14 },
    // More than in a room that the storm has been in
    leaves: { strewn: { from: 6, to: 9 }, mud: { from: 3, to: 6 } },
  },
  fussy: {
    ...{ pays: 200, nights: 1, minds: 2 },
    nature: { personality: "hurried", trait: "ordinary", purpose: "rest" },
  },
  // On two whole days, twice on each, as he wants some again after about six hours
  thermos: {
    ...{ pays: 150, nights: 3, fillsUp: true },
    nature: { personality: "ordinary", trait: "earlyBird", purpose: "rest" },
  },
}

export const BOOKINGS = {
  /** Somebody from outside, who asks for a room for the next day. */
  bookings: {
    /** Nobody does before this day, counted from the first, which is 0. */
    fromDay: 1,
    /** How likely it is on a day that somebody does, in percent, */
    percent: 60,
    /** and if the bank wasn't paid all that it was owed on the evening before. */
    percentOwing: 90,
    /** Between which times they phone, in minutes after midnight, */
    // After nearly all who come in that day, so that a room still free tends to stay so
    calls: { from: 17 * 60, to: 19 * 60 } satisfies TimeRange,
    /** and until when, if the line was busy or somebody stood at the desk. */
    until: 20 * 60,
    /** Between which times they come on the next day. */
    // Check-out is over by 11 AM, which leaves an hour to make up the room.
    comes: { from: 12 * 60, to: 17 * 60 } satisfies TimeRange,
    /** Any of these does, as likely as another. */
    who: [
      "planner",
      "henParty",
      "fussy",
      "thermos",
    ] satisfies CallerId[] as readonly CallerId[],
    callers: CALLERS,
  },
}
