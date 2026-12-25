import type { TimeRange } from "./ranges"

/* Who phones for a room for the next day, and what they are like. */

/** Everybody who may phone: see bookings.ts. */
export type CallerId = "planner"

/** What is so of one of them, whoever it is on that day. */
export type Caller = Readonly<{
  /** What they pay for a night, in percent of the price of the room. */
  pays: number
  /** For how many nights they come. */
  nights: number
}>

const CALLERS: Readonly<Record<CallerId, Caller>> = {
  // Nothing is wrong with them.
  planner: { pays: 120, nights: 1 },
}

export const BOOKINGS = {
  /** Somebody from outside, who asks for a room for the next day. */
  bookings: {
    /** Nobody does before this day, counted from the first, which is 0. */
    fromDay: 1,
    /** How likely it is on a day that somebody does, in percent. */
    percent: 60,
    /** Between which times they phone, in minutes after midnight, */
    // After nearly all who come in that day, so that a room still free tends to stay so
    calls: { from: 17 * 60, to: 19 * 60 } satisfies TimeRange,
    /** and until when, if the line was busy or somebody stood at the desk. */
    until: 20 * 60,
    /** Between which times they come on the next day. */
    // Check-out is over by 11 AM, which leaves an hour to make up the room.
    comes: { from: 12 * 60, to: 17 * 60 } satisfies TimeRange,
    callers: CALLERS,
  },
}
