import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Place, World } from "@/src/sim/world"
import { doBreakfast, isToClear, isToMake, setOutOf, todays } from "./breakfast"
import { cooksAt, setsOutAt } from "./places"
import { portionsOf } from "./portions"
import type { WholeState } from "./state"

/*
 * Auguste, once he lives at the inn: he makes the one breakfast for everybody, if no player has it in
 * hand by then, sets it out in the lobby and clears the dishes away. It takes of the larder what it would
 * take of a player, and is a thin one only if there is too little for more. Else he stands at his cooker.
 */

/** When he comes down with it, in minutes after midnight: well before guests help themselves. */
export const SETS_OUT = 8 * 60 + 30

/** Whether there is something for him to do at the table. */
const isDue = (state: WholeState, config: Config): boolean =>
  isToClear(state, config) ||
  (minutesIntoDay(timeOf(state, config), config) >= SETS_OUT &&
    isToMake(state, config))

/** Where he is at work. */
export const chefAt = (
  world: World,
  state: WholeState,
  config: Config,
): Place | null =>
  isDue(state, config) ? setsOutAt(world, config) : cooksAt(world, config)

/** The inn once he has done what there is to do at the table, if he works and is there. */
export const stepChefsBreakfast = (
  world: World,
  state: WholeState,
  isAtIt: boolean,
  config: Config,
): WholeState => {
  const place = state.town?.residents.auguste?.place
  if (!isAtIt || !place || !isDue(state, config)) return state
  const at = setsOutAt(world, config)
  if (!at || at.x !== place.x || at.y !== place.y) return state
  if (isToClear(state, config)) return doBreakfast(state, "", "clear", config)
  const set = doBreakfast(state, "", "setOut", config)
  const { how } = todays(set.town!, dayOf(timeOf(set, config), config)).set!
  // Nobody comes back for the rest of it.
  return how === "thin" && portionsOf(set.town!) >= setOutOf(set, config).more
    ? doBreakfast(set, "", "addRest", config)
    : set
}
