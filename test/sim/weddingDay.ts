import { CONFIG } from "@/src/sim/config"
import type { Inputs } from "@/src/shared/sim/input"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import { firstDayOf } from "@/src/sim/pickEvents"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { at, DAY, fridayNight, HOUR, minutesOf } from "./saturday"

/*
 * A later day on which somebody comes in to hold their wedding in the lobby, in an inn
 * without guests.
 */

export const WEDDING_DAY = firstDayOf(LATER_EVENTS, "wedding", CONFIG)
/** When they come in to ask, and the hour of the wedding itself. */
export const ASKS_AT = WEDDING_DAY * DAY + 9 * HOUR + 5
export const HOUR_AT = WEDDING_DAY * DAY + CONFIG.wedding.hour

/** Just before somebody comes in to ask. */
export const beforeAsking = (
  players: readonly string[] = ["ann"],
): GameState => {
  const night = fridayNight(world, { players })
  return {
    ...{ ...at(night, ASKS_AT - 1), guests: [] },
    keys: Object.fromEntries(
      Object.keys(night.keys).map((room) => [room, "rack"]),
    ),
    troubles: {
      ...{ random: 1, day: WEDDING_DAY, seen: ["wedding"] },
      due: [{ id: "wedding", at: ASKS_AT }],
    },
  }
}

/** Played on to a time, with these inputs. */
export const playedTo = (
  start: GameState,
  minutes: number,
  inputs: (state: GameState) => Inputs = () => ({}),
): GameState => {
  let state = start
  while (minutesOf(state) < minutes) state = tick(world, state, inputs(state))
  return state
}
