import type { Config } from "./config"
import { OWNER, ownerAt } from "./shoe"
import type { GameState, Guest } from "./state"
import { AS_GUEST } from "./visitor"
import type { World } from "./world"

const known = new WeakMap<GameState, GameState>()

/**
 * A state as it is drawn and heard, with whose shoe it is among the guests while they are
 * on the street: see shoe.ts. It is the same state at any other time.
 */
export const withOwner = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { shoe, guests, step } = state
  const place = ownerAt(world, state, config)
  if (!shoe || !place) return state
  const before = known.get(state)
  if (before) return before
  const { look, says } = shoe
  const owner: Guest = {
    ...{ ...AS_GUEST, id: OWNER, look, place, room: null, plan: "leave" },
    ...(says && step >= says.since && { says }),
  }
  const seen = { ...state, guests: [...guests, owner] }
  known.set(state, seen)
  return seen
}
