import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * Has something go wrong soon that is otherwise left to chance: for trying it out, in a
 * development build and in tests. It comes on the first day too, if that is asked for.
 */

/** What can be asked for, by its name in the address: `?trouble=bat`. */
const ON_DEMAND = ["bat"] as const
export type OnDemand = (typeof ON_DEMAND)[number]

export const onDemandOf = (text: string | null): OnDemand | undefined =>
  ON_DEMAND.find((each) => each === text)

/** In so many minutes of the clock. */
// 3 seconds
const SOON = 5

/** The state with that to come, in place of whatever else was drawn for the day. */
export const withTroubleSoon = (
  state: GameState,
  _: OnDemand,
  config: Config,
): GameState => {
  const now =
    state.playFrom === null ? config.startMinute : timeOf(state, config)
  const batAt = Math.ceil(now) + SOON
  const { random } = state.troubles
  return { ...state, troubles: { random, day: dayOf(batAt, config), batAt } }
}
