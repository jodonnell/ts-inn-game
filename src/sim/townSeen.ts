import type { GameState, Guest, Townsperson } from "./state"
import { AS_GUEST } from "./visitor"

/* People from the town for who draws and hears them, as others are who are no guests. */

/** What one of them does, as a guest would. */
const doingOf = (
  { does, since }: Townsperson,
  step: number,
): Pick<Guest, "plan" | "doing"> => {
  switch (does) {
    case "sits":
      return { plan: "sit", doing: "sitting" }
    case "rises":
      return {
        plan: "sit",
        doing: { rises: step - since, from: "seat", then: "toBed" },
      }
    default:
      return { plan: "leave" }
  }
}

const asGuest = (who: Townsperson, step: number): Guest => {
  const { id, look, place, seat, bar, says, tipsy } = who
  return {
    ...{ ...AS_GUEST, id, look, place, bar, room: null },
    ...(seat !== undefined && { seat }),
    ...(says && step >= says.since && { says }),
    ...(tipsy && { tipsy }),
    ...doingOf(who, step),
  }
}

const known = new WeakMap<GameState, GameState>()

/** A state with them among the guests. It is the same if nobody of them is about. */
export const withTown = (state: GameState): GameState => {
  const people = state.bar?.town?.people ?? []
  if (people.length === 0) return state
  const before = known.get(state)
  if (before) return before
  const all = people.map((who) => asGuest(who, state.step))
  const seen = { ...state, guests: [...state.guests, ...all] }
  known.set(state, seen)
  return seen
}
