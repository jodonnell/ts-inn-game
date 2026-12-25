import { MINUTES_PER_DAY, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * What events of later days share in what they need to be tried out: see `tryOut` in
 * pickEvents.ts. No game of players has any of it.
 */

/** When all have to be up, in minutes after midnight. */
const UP_AT = 8 * 60

/**
 * The same inn with all of its guests up in good time and staying in that day, and nobody
 * else to come or to call.
 */
export const allStayIn = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const today = todayOf(state, config)
  const at = Math.floor(timeOf(state, config))
  return {
    ...state,
    arrivals: { day: today, came: 0, due: [] },
    phone: { ...state.phone, day: today, calls: [] },
    guests: state.guests.map((each): Guest => {
      const { worksHere: _, hungover: __, ...guest } = each
      void [_, __]
      return {
        ...{ ...guest, purpose: "rest", decided: today },
        alarm: today * MINUTES_PER_DAY + UP_AT,
        checksOut: Math.max(guest.checksOut, today + 1),
        craving: guest.craving ?? {
          ...{ level: 0, at, rises: config.coffee.rises.from },
        },
      }
    }),
  }
}
