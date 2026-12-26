import { NO_INPUT, type Inputs } from "@/src/shared/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { WholeState } from "@/src/game/sim/state"
import { tick } from "@/src/game/sim/tick"
import { afternoonInTown } from "@/src/sim/town/begin"
import type { Town } from "@/src/game/sim/state"
import type { Place } from "@/src/sim/world"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"

/* Days at the inn and nights in the street, to look at what one brings the other. */

export const begun = (players: readonly string[] = ["ann"], seed = 5) =>
  afternoonInTown(innWorld, { seed, players })

export const pressing = { ...NO_INPUT, interactPressed: true }

/** So many steps later. */
export const after = (
  state: WholeState,
  steps: number,
  inputs: Inputs = {},
): WholeState => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, inputs)
  return now
}

export const withTown = (
  state: WholeState,
  more: Partial<Town>,
): WholeState => ({
  ...state,
  town: { ...state.town!, ...more },
})

export const withAt = (
  state: WholeState,
  place: Place,
  id?: string,
): WholeState => ({
  ...state,
  players: state.players.map((each) =>
    id === undefined || each.id === id ? { ...each, place } : each,
  ),
})

/** The same moment, but at another time of that day. */
export const atTime = (state: WholeState, minute: number): WholeState => {
  const now = timeOf(state, CONFIG)
  const day = Math.floor(now / MINUTES_PER_DAY)
  const step =
    state.step + stepsIn(day * MINUTES_PER_DAY + minute - now, CONFIG)
  return { ...state, step: Math.round(step) }
}

export const minuteOf = (state: WholeState) =>
  timeOf(state, CONFIG) % MINUTES_PER_DAY

/** Steps until something is so, or fails. */
export const until = (
  state: WholeState,
  isSo: (state: WholeState) => boolean,
  inputs: Inputs = {},
  most = 4000,
): WholeState => {
  let now = state
  for (let i = 0; i < most; i += 1) {
    if (isSo(now)) return now
    now = tick(innWorld, now, inputs)
  }
  throw new Error("It never came to that")
}
