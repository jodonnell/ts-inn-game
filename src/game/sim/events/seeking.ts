import type { Night } from "@/src/outside/town/sim/state"
import { strayAt } from "@/src/outside/town/sim/stray"
import type { Place } from "@/src/sim/world"
import type { Town, WholeState } from "../state"
import { withEvents, withGuest } from "./now"

/* Who went for a short walk, on a trip out there, and as that is over: see wentOut.ts. */

/** What a town has as all go out: the night, with who sits there. */
export const soughtOn = (
  { guests }: Pick<WholeState, "guests">,
  { events }: Town,
  night: Night,
): Pick<Town, "night" | "events"> => {
  const { wentOut, talks: _, ...others } = events ?? {}
  void _
  const guest = guests.find(({ id }) => id === wentOut?.who)
  // Whoever talks here has been left.
  const kept = { ...others, ...(wentOut && { wentOut }) }
  if (!guest || (wentOut?.does !== "goes" && wentOut?.does !== "isOut"))
    return { night, ...(events && { events: kept }) }
  const { id, look } = guest
  const stray = strayAt(wentOut.at, { id, look }, night.began)
  return {
    night: { ...night, stray },
    events: { ...others, wentOut: { ...wentOut, does: "sought" } },
  }
}

/** The state as a trip is over: they have come along to this place in the inn, or are still out. */
export const afterTrip = (
  state: WholeState,
  fetched: Place | null,
): WholeState => {
  const wentOut = state.town?.events?.wentOut
  if (wentOut?.does !== "sought") return state
  const guest = state.guests.find(({ id }) => id === wentOut.who)
  if (!guest) return withEvents(state, { wentOut: undefined })
  if (!fetched)
    return withEvents(state, {
      // Who was still on their way out of the door goes on with that.
      wentOut: { ...wentOut, does: guest.plan === "out" ? "isOut" : "goes" },
    })
  return withEvents(
    withGuest(state, { ...guest, plan: "comeBack", place: fetched }),
    { wentOut: { ...wentOut, does: "thanks", since: state.step } },
  )
}
