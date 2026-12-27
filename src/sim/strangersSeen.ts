import { BOB } from "./bob"
import type { GameState, Guest } from "./state"
import { AS_GUEST } from "./visitor"

const known = new WeakMap<GameState, GameState>()

/** Bob as a guest, who uses the doors as guests do, so that nothing is to be opened for him. */
const asGuest = (
  { place, look, says, does }: NonNullable<GameState["strayBob"]>,
  step: number,
): Guest => ({
  ...{ ...AS_GUEST, id: BOB, look, place, room: null, plan: "leave" },
  ...(says && step >= says.since && { says }),
  ...(does === "lies" && { doing: "sleeping" }),
})

/**
 * A state as it is drawn and heard, with whoever comes in and is no guest among the guests:
 * see bob.ts. It is the same state at any other time.
 */
export const withStrangers = (state: GameState): GameState => {
  const { strayBob: bob, guests, step } = state
  if (!bob) return state
  const before = known.get(state)
  if (before) return before
  const seen = { ...state, guests: [...guests, asGuest(bob, step)] }
  known.set(state, seen)
  return seen
}
