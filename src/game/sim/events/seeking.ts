import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { TILE } from "@/src/outside/town/sim/place"
import { STRAY, strayAt } from "@/src/outside/town/sim/stray"
import type { Place } from "@/src/sim/world"
import type { WholeState } from "../state"
import { withEvents, withGuest } from "./now"
import { afterWalk } from "./walkAlong"

/* Who went for a short walk, in the street while anybody is out there: see wentOut.ts. */

/**
 * The state with them where they sit, for as long as they are out. Nobody sees them come or go: that
 * waits while anybody is near. The inn has nothing more to do with them while they are sought, which is
 * once somebody is with them.
 */
export const withSought = (state: WholeState): WholeState => {
  const { yard, town } = state
  const night = town?.night
  const wentOut = town?.events?.wentOut
  if (!yard || !town || !night || (!wentOut && !night.stray)) return state
  const { stray, ...others } = night
  // Who is walked somewhere is none of those: see walkAlong.ts.
  if (stray?.to) return state
  const guest = state.guests.find(({ id }) => id === wentOut?.who)
  const isOut = wentOut?.does === "isOut" || wentOut?.does === "sought"
  if (!guest || !isOut || (stray && stray.id !== guest.id))
    return stray ? { ...state, town: { ...town, night: others } } : state
  const isNear = Object.values(yard.fighters).some(
    (each) => farBetween(each, stray ?? wentOut.at) < STRAY.near * TILE,
  )
  if (!stray) {
    if (isNear) return state
    const { id, look } = guest
    const sits = strayAt(wentOut.at, { id, look }, state.step)
    return { ...state, town: { ...town, night: { ...night, stray: sits } } }
  }
  const does = isNear || stray.does !== "waits" ? "sought" : "isOut"
  return does === wentOut.does
    ? state
    : withEvents(state, { wentOut: { ...wentOut, does } })
}

/** The state as somebody comes in: with them to this place in the inn, or not. */
export const afterTrip = (
  state: WholeState,
  fetched: Place | null,
  isOver: boolean,
): WholeState => {
  const { wentOut, walkAlong } = state.town?.events ?? {}
  if (walkAlong?.does === "walks")
    return afterWalk(state, walkAlong, fetched, isOver)
  if (!wentOut) return state
  const guest = state.guests.find(({ id }) => id === wentOut.who)
  if (fetched && guest)
    return withEvents(
      withGuest(state, { ...guest, plan: "comeBack", place: fetched }),
      { wentOut: { ...wentOut, does: "thanks", since: state.step } },
    )
  return isOver && wentOut.does === "sought"
    ? withEvents(state, { wentOut: { ...wentOut, does: "isOut" } })
    : state
}
