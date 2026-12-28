import type { Config } from "@/src/sim/config"
import { LATER_EVENTS } from "@/src/sim/laterEvents"
import type { LaterEvent } from "@/src/sim/pickEvents"
import type { World } from "@/src/sim/world"
import type { WholeState } from "../state"

/*
 * All that a day may bring in a game with a town: what there is in the usual game, and what
 * needs the world around the inn. To add one, add it here, with what it does in a file of its
 * own and its numbers in numbers.ts.
 */

export type TownEvent = Omit<LaterEvent, "start"> &
  Readonly<{
    /** Whether there is what it needs as its day begins. It is missing if it needs nothing. */
    may?: (state: WholeState) => boolean
    /** The state as it begins, at the end of a step. It sees to its own end. */
    start: (world: World, state: WholeState, config: Config) => WholeState
  }>

/** Those that only a game with a town has. */
export const NEW_EVENTS: readonly TownEvent[] = []

export const TOWN_EVENTS: readonly TownEvent[] = [
  ...LATER_EVENTS,
  ...NEW_EVENTS,
]
