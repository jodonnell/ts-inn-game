import { BOB } from "./bob"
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
  { place }: Pick<Stranger, "place">,
  look: number,
  says: Guest["says"],
  step: number,
): Guest => ({
  ...{ ...AS_GUEST, id, look, place, room: null, plan: "leave" },
  ...(says && step >= says.since && { says }),
})

/** Everybody who is there now. */
const strangersIn = (
  world: World,
  state: GameState,
  config: Config,
): readonly Readonly<{ guest: Guest; isAtDoor: boolean }>[] => {
  const { mother, strayBob: bob, step } = state
  const at = childAt(world, state, config)
  const strangers =
    at && at.does !== "isGone"
      ? [
          {
            guest: asGuest(CHILD, at, mother?.look ?? 0, mother?.says, step),
            isAtDoor: at.isAtDoor,
          },
        ]
      : []
  // He uses the doors as guests do, so that nothing is to be opened for him.
  const lies = bob?.does === "lies" && ({ doing: "sleeping" } as const)
  const his = bob && {
    guest: { ...asGuest(BOB, bob, bob.look, bob.says, step), ...lies },
    isAtDoor: false,
  }
  return his ? [...strangers, his] : strangers
}

/**
 * A state as it is drawn and heard, with whoever comes in and is no guest among the guests:
 * see stranger.ts. The front door is open for them. It is the same state at any other time.
 */
export const withStrangers = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (!state.mother && !state.strayBob) return state
  const before = known.get(state)
  if (before) return before
  const there = strangersIn(world, state, config)
  if (there.length === 0) return state
  const front = there.some(({ isAtDoor }) => isAtDoor) && frontDoorOf(world)
  const seen = {
    ...state,
    guests: [...state.guests, ...there.map(({ guest }) => guest)],
    doors: front ? { ...state.doors, [front.id]: true } : state.doors,
  }
  known.set(state, seen)
  return seen
}
