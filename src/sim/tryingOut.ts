import { MINUTES_PER_DAY } from "./clock"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * What the inn needs for games that begin shortly before an event, to try it out: see
 * `tryOut` in pickEvents.ts, and laterDay.ts. No game of players goes by any of it.
 */

/** Nobody checks out before the night after that day is over. */
export const stayOn = (_: World, state: GameState): GameState => ({
  ...state,
  guests: state.guests.map((guest): Guest => ({
    ...{ ...guest, checksOut: guest.checksOut + 1 },
    ...(guest.alarm !== undefined && {
      alarm: guest.alarm + MINUTES_PER_DAY,
    }),
  })),
})
