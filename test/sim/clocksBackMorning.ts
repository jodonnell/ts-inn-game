import type { GameState } from "@/src/sim/state"

/** The game with guests who all know what time it is. */
export const withoutHourOff = (state: GameState): GameState => ({
  ...state,
  guests: state.guests.map(({ hourOff: _, ...guest }) => {
    void _
    return guest
  }),
})
