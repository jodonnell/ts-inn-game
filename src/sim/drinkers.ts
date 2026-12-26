import { shared } from "./shared"
import type { GameState, Guest, Townsperson } from "./state"

/*
 * Whoever sits in the bar and can be served, whether they are a guest of the inn or come from the
 * town: see barVisits.ts and townspeople.ts.
 */

/** What the bar has to do with somebody who sits there. */
export type Drinker = Pick<Guest, "id" | "place" | "seat" | "bar" | "says">

type State = Pick<GameState, "guests" | "bar">

/** Everybody who sits in a seat, with what they have in the bar if anything. */
export const drinkersIn = ({ guests, bar }: State): readonly Drinker[] => [
  ...guests.filter(({ plan, seat }) => plan === "sit" && seat !== undefined),
  ...(bar?.town?.people ?? []).filter(({ does }) => does === "sits"),
]

type Changed = Readonly<{
  bar: NonNullable<Guest["bar"]>
  says: NonNullable<Guest["says"]>
}>

/** The state with the one of this id changed so, wherever they are from. */
export const withDrinker = <T extends State>(
  state: T,
  id: string,
  change: (visit: Changed["bar"]) => Changed | null,
): T => {
  const changed = <Who extends Guest | Townsperson>(who: Who): Who =>
    who.id === id && who.bar ? { ...who, ...change(who.bar) } : who
  const guests = shared(state.guests, state.guests.map(changed))
  if (guests !== state.guests) return { ...state, guests }
  const { bar } = state
  if (!bar?.town) return state
  const { people } = bar.town
  const next = shared(people, people.map(changed))
  return next === people
    ? state
    : { ...state, bar: { ...bar, town: { ...bar.town, people: next } } }
}
