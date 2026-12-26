import { timeOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { NO_INPUT, type PlayerInput } from "@/src/shared/sim/input"
import type { GameState, Guest, Player } from "@/src/sim/state"

/*
 * What many tests of the rules do with a state, and press in it.
 */

/** Interact, in the step in which it goes down, */
export const PRESS: PlayerInput = {
  ...{ ...NO_INPUT, interactPressed: true, interactHeld: true },
}
/** in those while it is held, */
export const HOLD: PlayerInput = { ...NO_INPUT, interactHeld: true }
/** and if it is let go again within one. */
export const TAP: PlayerInput = { ...NO_INPUT, interactPressed: true }

/** The guest with this id, who is there. */
export const guestOf = (
  { guests }: Pick<GameState, "guests">,
  id: string,
): Guest => guests.find((guest) => guest.id === id)!

/** The player with this id, who is there. */
export const playerOf = (
  { players }: Pick<GameState, "players">,
  id = "ann",
): Player => players.find((player) => player.id === id)!

/** The state with the guest with this id changed. */
export const withGuest = (
  state: GameState,
  id: string,
  change: Partial<Guest>,
): GameState => ({
  ...state,
  guests: state.guests.map((each) =>
    each.id === id ? { ...each, ...change } : each,
  ),
})

/** The state with the fire burned down, so that no guest waits longer for it. */
export const withLowFire = <T extends GameState>(state: T): T => ({
  ...state,
  fire: { fed: Math.floor(timeOf(state, CONFIG)) - CONFIG.fire.lasts, work: 0 },
})
