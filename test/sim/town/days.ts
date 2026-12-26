import { NO_INPUT, type Inputs } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { afternoonInTown } from "@/src/sim/town/begin"
import type { Town } from "@/src/sim/town/state"
import type { Place } from "@/src/sim/world"
import { MINUTES_PER_DAY, stepsIn, timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"

/* Days at the inn and nights in the street, to look at what one brings the other. */

export const begun = (players: readonly string[] = ["ann"], seed = 5) =>
  afternoonInTown(innWorld, { seed, players })

export const pressing = { ...NO_INPUT, interactPressed: true }

/** So many steps later. */
export const after = (
  state: GameState,
  steps: number,
  inputs: Inputs = {},
): GameState => {
  let now = state
  for (let i = 0; i < steps; i += 1) now = tick(innWorld, now, inputs)
  return now
}

export const withTown = (state: GameState, more: Partial<Town>): GameState => ({
  ...state,
  town: { ...state.town!, ...more },
})

export const withAt = (
  state: GameState,
  place: Place,
  id?: string,
): GameState => ({
  ...state,
  players: state.players.map((each) =>
    id === undefined || each.id === id ? { ...each, place } : each,
  ),
})

/** The same moment, but at another time of that day. */
export const atTime = (state: GameState, minute: number): GameState => {
  const now = timeOf(state, CONFIG)
  const day = Math.floor(now / MINUTES_PER_DAY)
  const step =
    state.step + stepsIn(day * MINUTES_PER_DAY + minute - now, CONFIG)
  return { ...state, step: Math.round(step) }
}

export const minuteOf = (state: GameState) =>
  timeOf(state, CONFIG) % MINUTES_PER_DAY

/** Steps until something is so, or fails. */
export const until = (
  state: GameState,
  isSo: (state: GameState) => boolean,
  inputs: Inputs = {},
  most = 4000,
): GameState => {
  let now = state
  for (let i = 0; i < most; i += 1) {
    if (isSo(now)) return now
    now = tick(innWorld, now, inputs)
  }
  throw new Error("It never came to that")
}
