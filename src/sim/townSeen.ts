import type { GameState, Guest, Townsperson } from "./state"

/* People from the town for who draws and hears them, as others are who are no guests. */

/** Somebody who is no guest as one, for who draws them, as others are who are none. */
export const AS_GUEST = {
  ...{ plan: "stay" },
  ...{ personality: "ordinary", trait: "ordinary", purpose: "rest" },
  tired: { level: 0, at: 0, rises: 0, falls: 0, isFalling: true },
  restless: { level: 0, at: 0, rises: 0 },
  ...{ cameOn: 0, checksOut: 1, moved: false, wrong: null },
  ...{ looked: 0, wet: false, sinceMud: 0, waited: 0, unanswered: 0 },
} as const satisfies Omit<Guest, "id" | "look" | "place" | "room">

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
