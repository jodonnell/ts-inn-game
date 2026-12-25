import { dayOf, MINUTES_PER_DAY, timeOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"
import type { World } from "./world"

/**
 * The inn with nobody who leaves within two days, for an event to be tried out that needs
 * many guests: see `tryOut` in laterEvents.ts.
 */
export const stayTwoDays = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const leaves = dayOf(timeOf(state, config), config) + 2
  return {
    ...state,
    guests: state.guests.map((guest) => {
      const later = Math.max(0, leaves - guest.checksOut)
      return {
        ...{ ...guest, checksOut: guest.checksOut + later },
        ...(guest.alarm !== undefined && {
          alarm: guest.alarm + later * MINUTES_PER_DAY,
        }),
      }
    }),
  }
}
