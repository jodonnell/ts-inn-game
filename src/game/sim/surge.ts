import { SURGE, surgeAt, surgeOn, type SurgeNow } from "@/src/shared/sim/surge"
import { dayAt, STEPS_PER_MINUTE } from "@/src/shared/sim/weather"
import { hasStep } from "./scrubber"
import { nowOf } from "./weather"
import type { WholeState } from "./state"

/*
 * What a surge does in a game with something outside: the generator has twice as much to do, as
 * the air of the inn has, unless the scrubber is sealed, and all who hunt in the street are on edge. When one comes is said in
 * src/shared/sim/surge.ts. There are none before the first filter for a mask is made, as less than
 * a minute outdoors leaves no time to get home.
 */

/** So many times as much the generator burns in it. */
const BURNS = 2

type Timed = Pick<WholeState, "step" | "weather">

/** Whether there is one now, or one comes. */
export const surgeNow = (state: Timed, ahead = 0): SurgeNow =>
  surgeAt(state.weather, nowOf(state, ahead))

export const isSurging = (state: Timed): boolean => surgeNow(state).is === "on"

/** Of the steps up to now, as many as this, how many were in one. */
const surgingIn = (state: Timed, steps: number): number => {
  if (!state.weather?.surges) return 0
  const now = nowOf(state)
  const at = surgeOn(state.weather, dayAt(now))
  if (at === null) return 0
  const since = Math.round((now - at) * STEPS_PER_MINUTE)
  return Math.max(0, Math.min(since, SURGE.lasts) - Math.max(0, since - steps))
}

/** For how many steps' worth the generator has burnt in so many up to now. */
export const burntIn = (
  state: Timed & Pick<WholeState, "projects">,
  steps: number,
): number =>
  hasStep(state, "seal") ? steps : steps + (BURNS - 1) * surgingIn(state, steps)

/** From now on there are surges, once there is a filter for the first time. */
export const withSurges = (state: WholeState): WholeState => {
  const { weather, town } = state
  if (!weather || weather.surges || !town?.owns.includes("filter")) return state
  const surges = { since: Math.ceil(nowOf(state)) }
  return { ...state, weather: { ...weather, surges } }
}
