import { playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { endingStartOf } from "./ending"
import { cutPower, isPowerOut } from "./power"
import type { GameState } from "./state"

/*
 * What goes wrong on the first day, and when. It comes at set moments of play, so it is
 * the same for every player. How it ends is in ending.ts.
 */

/** The state after a step of play, with what goes wrong in it. */
export const stepFirstDay = (state: GameState, config: Config): GameState => {
  if (state.playFrom === null) return state
  const now = playStepAt(state)
  const { firstDay, startMinute } = config
  if (now === stepsIn(firstDay.powerOut - startMinute, config))
    return cutPower(state)
  // Nobody has seen to it all evening, but the ending is to be seen.
  if (now === endingStartOf("headlights", config) && isPowerOut(state))
    return { ...state, power: { back: state.step } }
  return state
}
