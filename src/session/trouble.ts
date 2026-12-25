import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { beginSmoke } from "@/src/sim/smoke"
import type { GameState } from "@/src/sim/state"

/*
 * What goes wrong on later days, on demand: for the dev build only, with `?trouble=` and
 * the name of one in the address. It begins a few seconds after play has, in a new game
 * alone or in one that goes on.
 */

/** Each by its name, and how it begins. */
const TROUBLES: Readonly<Record<string, (state: GameState) => GameState>> = {
  smoke: (state) => beginSmoke(innWorld, state, CONFIG),
}
const AFTER = 5 * CONFIG.stepsPerSecond

/** Gives each state of a game as it is, but for the one in which the trouble begins. */
export const createTrouble = (name: string | null) => {
  let left = AFTER
  return (state: GameState): GameState => {
    if (name === null || !Object.hasOwn(TROUBLES, name)) return state
    if (state.playFrom === null || left < 0) return state
    left -= 1
    return left < 0 ? TROUBLES[name](state) : state
  }
}
