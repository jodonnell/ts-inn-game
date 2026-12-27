import type { GameState, Guest } from "./state"

/*
 * What games need that are to try out something with guests who are in: see barTryOut.ts.
 * No game of players goes by it.
 */

/** A guest who is well and stays in on that day. */
const keptIn = (guest: Guest): Guest => {
  const {
    outing: _,
    hungover: __,
    shift: ___,
    leavesMess: ____,
    ...others
  } = guest
  void [_, __, ___, ____]
  return others
}

/** All are, so that there is always somebody for it. */
export const withAllIn = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(keptIn),
})
