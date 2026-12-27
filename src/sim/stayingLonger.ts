import { MINUTES_PER_DAY } from "./clock"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * Games to try an event out, see laterDay.ts, in which guests leave on another day than
 * they would.
 */

/** A guest who sleeps, and checks out on this day. */
const leavingOn = (guest: Guest, checksOut: number): Guest => {
  const { alarm } = guest
  const later = (checksOut - guest.checksOut) * MINUTES_PER_DAY
  return {
    ...{ ...guest, checksOut },
    ...(alarm !== undefined && { alarm: alarm + later }),
  }
}

/**
 * All sleep there on the night after the event too, and nobody has work to go to, or was at
 * a party.
 */
export const allStayIdle = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(({ worksHere: __, hungover: ___, ...guest }, i) => {
    void [__, ___]
    return {
      ...leavingOn(guest, Math.max(guest.checksOut, state.troubles.day + 1)),
      purpose: i % 2 === 0 ? "vacation" : "rest",
    }
  }),
})
