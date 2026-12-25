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

/** All leave on the day of the event. */
export const allLeaveThen = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest) => leavingOn(guest, state.troubles.day)),
})

/** All sleep there on the night after the event too. */
export const allStayThen = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    leavingOn(guest, Math.max(guest.checksOut, state.troubles.day + 1)),
  ),
})

/** The same, and nobody has work to go to, or was at a party. */
export const allStayIdle = (world: World, state: GameState): GameState => {
  const staying = allStayThen(world, state)
  return {
    ...staying,
    guests: staying.guests.map(
      ({ worksHere: _, hungover: __, ...guest }, i) => {
        void [_, __]
        return { ...guest, purpose: i % 2 === 0 ? "vacation" : "rest" }
      },
    ),
  }
}
