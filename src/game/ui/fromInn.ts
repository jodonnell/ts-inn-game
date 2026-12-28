import { airIs } from "@/src/game/sim/air"
import { isOut } from "@/src/game/sim/people"
import type { WholeState } from "@/src/game/sim/state"
import type { Call } from "@/src/outside/town/ui/townHud"
import { isPowerOut } from "@/src/sim/power"
import { isAtFrontDesk } from "@/src/sim/standing"

/**
 * What is to be seen to at the inn, for who is out while a friend minds it: only one thing at
 * a time, and first what is over the soonest.
 */
export const calledFor = (state: WholeState, id: string): Call | null => {
  if (!isOut(state, id)) return null
  const isMinded = state.players.some(
    (each) => !each.away && !isOut(state, each.id),
  )
  if (!isMinded) return null
  if (state.phone.rings) return "rings"
  // It is bad only if the power has been out for long.
  if (airIs(state) !== "good") return "air"
  if (isPowerOut(state)) return "power"
  return state.guests.some(isAtFrontDesk) ? "waits" : null
}
