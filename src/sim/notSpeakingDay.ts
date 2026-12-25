import type { GameState, Guest } from "./state"

/*
 * What a game needs to try out two guests who stop speaking to each other: see
 * notSpeaking.ts, and laterDay.ts for that game. No game of players goes by it.
 */

/** The guests stay a night longer, so that it isn't the last day of all of them. */
export const withLongerStays = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest) => ({
    ...guest,
    checksOut: guest.checksOut + 1,
  })),
})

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

/** All are, so that there are always two for it. */
export const withAllIn = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(keptIn),
})
