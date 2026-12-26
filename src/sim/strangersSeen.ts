import type { Config } from "./config"
import { CHILD, childAt } from "./mothersBox"
import type { GameState, Guest } from "./state"
import type { Stranger } from "./stranger"
import { AS_GUEST, frontDoorOf } from "./visitor"
import type { World } from "./world"

const known = new WeakMap<GameState, GameState>()

/** One of them as a guest, for who draws and hears them. */
const asGuest = (
  id: string,
  { place }: Stranger,
  look: number,
  says: Guest["says"],
  step: number,
): Guest => ({
  ...{ ...AS_GUEST, id, look, place, room: null, plan: "leave" },
  ...(says && step >= says.since && { says }),
})

/**
 * A state as it is drawn and heard, with whoever comes in and is no guest among the guests:
 * see stranger.ts. The front door is open for them. It is the same state at any other time.
 */
export const withStrangers = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { mother, step } = state
  const child = childAt(world, state, config)
  if (!mother || !child || child.does === "isGone") return state
  const before = known.get(state)
  if (before) return before
  const front = frontDoorOf(world)
  const seen = {
    ...state,
    guests: [
      ...state.guests,
      asGuest(CHILD, child, mother.look ?? 0, mother.says, step),
    ],
    doors:
      child.isAtDoor && front
        ? { ...state.doors, [front.id]: true }
        : state.doors,
  }
  known.set(state, seen)
  return seen
}
