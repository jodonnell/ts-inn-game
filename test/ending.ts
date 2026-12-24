import { endingOverAt, endingStartOf, type EndingPart } from "@/src/sim/ending"

/*
 * The ending of the first day, in a game that began at once: with whoever has reserved
 * a room served by a player after a while.
 */

const NOT_YET = { playFrom: 0, visit: null } as const
export const SERVED = {
  playFrom: 0,
  visit: { served: endingStartOf("asks", NOT_YET) + 100 },
} as const

/** The step at which a part of it starts. */
export const startOf = (part: EndingPart) => endingStartOf(part, SERVED)
/** The step from which it is over. */
export const OVER = endingOverAt(SERVED)
