import { airIs } from "@/src/game/sim/air"
import { isOut } from "@/src/game/sim/people"
import { surgeNow } from "@/src/game/sim/surge"
import type { WholeState } from "@/src/game/sim/state"
import type { Call } from "@/src/outside/town/ui/townHud"
import { isPowerOut } from "@/src/sim/power"
import { isAtFrontDesk } from "@/src/sim/standing"

/** What a surge is called for who is out, as it comes and while it is there. */
const SURGES = { warns: "turns", on: "surges" } as const

/**
 * What is told to who is out, only one thing at a time: a surge, which is there for less than a
 * minute, and then what is to be seen to at the inn while a friend minds it. First what is over
 * the soonest.
 */
export const calledFor = (state: WholeState, id: string): Call | null => {
  if (!isOut(state, id)) return null
  const { is } = surgeNow(state)
  if (is !== "none") return SURGES[is]
  const isMinded = state.players.some(
    (each) => !each.away && !isOut(state, each.id),
  )
  if (!isMinded) return null
  // It is told only for some seconds.
  const { note } = state.town?.events ?? {}
  if (note?.id === "feverComes") return "ill"
  if (note?.id === "feverTaken") return "fetched"
  if (state.phone.rings) return "rings"
  // It is bad only if the power has been out for long.
  if (airIs(state) !== "good") return "air"
  if (isPowerOut(state)) return "power"
  return state.guests.some(isAtFrontDesk) ? "waits" : null
}
