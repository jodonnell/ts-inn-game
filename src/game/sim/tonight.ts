import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { dishOf, type Dish } from "@/src/sim/dinner"
import type { LootId } from "@/src/outside/town/sim/place"
import { isDinnerApart, setOutOf, TOO_LATE } from "./breakfast"
import { forDinner, headsOf, isFed, portionsOf } from "./portions"
import type { WholeState } from "./state"
import { innHas } from "./storeroom"

/*
 * What there is for dinner, what each takes, and which it comes to: that which a player has picked at
 * the stove, or the usual one, or the best below it that there is enough for. When there is dinner:
 * see dinner.ts.
 */

/** What was picked for a day. */
export type Tonight = Readonly<{ day: number; dish: Dish }>

/** From the least to the best. */
export const DISHES: readonly Dish[] = ["soup", "usual", "feast"]
/** Any one of these goes into a feast: that which is worth least goes first. */
export const GOOD_THINGS: readonly LootId[] = ["tins", "wine", "coffee"]

/** What the inn would make a feast with, if it has anything. */
export const goodThingOf = ({
  town,
}: Pick<WholeState, "town">): LootId | null =>
  GOOD_THINGS.find((each) => innHas(town!, each) > 0) ?? null

const today = (state: WholeState, config: Config) =>
  dayOf(timeOf(state, config), config)

/** Which was picked for today. */
export const pickedOf = (state: WholeState, config: Config): Dish => {
  const { tonight } = state.town!
  return tonight?.day === today(state, config) ? tonight.dish : "usual"
}

/** How many portions each takes, of an inn that has had its breakfast or goes without. */
const takesOf = (
  state: WholeState,
  hadBreakfast: boolean,
  config: Config,
): Readonly<Record<Dish, number>> => {
  const all = forDinner(headsOf(state).length)
  const cost = (dish: Dish) => {
    // There is nothing in the pot yet if nobody has had any breakfast.
    if (!hadBreakfast) return Math.max(1, all[dish])
    // Breakfast has taken all of it: see `isDinnerApart`.
    return isDinnerApart(state, config)
      ? all[dish]
      : Math.max(0, all[dish] - all.usual)
  }
  return { soup: cost("soup"), usual: cost("usual"), feast: cost("feast") }
}

/** How much food there is for dinner, and how much each takes: breakfast goes first if it is still to come. */
export const larderFor = (state: WholeState, config: Config) => {
  const town = state.town!
  const has = portionsOf(town)
  const hadBreakfast = isFed(town, today(state, config))
  const isToCome =
    !hadBreakfast &&
    has > 0 &&
    minutesIntoDay(timeOf(state, config), config) < TOO_LATE
  const { thin, more } = setOutOf(state, config)
  return {
    /** There is nothing for a dinner at all: no breakfast that left something, nor any food. */
    isBare: !hadBreakfast && has === 0,
    food: isToCome ? Math.max(0, has - thin - more) : has,
    takes: takesOf(state, hadBreakfast || isToCome, config),
  }
}

/** What there is too little of for this one, or null. Soup can always be made of what breakfast left. */
export const lacksOf = (
  state: WholeState,
  dish: Dish,
  { food, takes, isBare }: ReturnType<typeof larderFor>,
): "food" | "good" | null => {
  if (dish === "soup") return isBare ? "food" : null
  if (food < takes[dish]) return "food"
  return dish === "feast" && goodThingOf(state) === null ? "good" : null
}

/** What it comes to: the best that there is enough for, and no better than what was picked. */
export const dishFor = (state: WholeState, config: Config): Dish => {
  const larder = larderFor(state, config)
  return DISHES.slice(0, DISHES.indexOf(pickedOf(state, config)) + 1).findLast(
    (dish) => lacksOf(state, dish, larder) === null,
  )!
}

/** Today's dinner, on the table or eaten. */
export const servedToday = (state: WholeState, config: Config): Dish | null => {
  const { dinner } = state
  return dinner && dayOf(dinner.from, config) === today(state, config)
    ? dishOf(dinner)
    : null
}

/** Whether today's was less than what was picked. */
export const fellShort = (state: WholeState, config: Config): boolean => {
  const served = servedToday(state, config)
  return (
    served !== null &&
    DISHES.indexOf(served) < DISHES.indexOf(pickedOf(state, config))
  )
}
