import { dayOf, minutesIntoDay, stepsIn, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isFireLow } from "@/src/sim/fire"
import { isKitchenOpen } from "@/src/sim/kitchen"
import type { Town, WholeState } from "./state"

/*
 * What the inn has of the food and the fuel that somebody brought home: on the next morning
 * the soup is ready, and for a day the stove burns by itself. Without them all is as ever.
 */

/** Whether one of them is of any use today, and what. */
export const suppliedToday = (
  state: WholeState,
  config: Config,
): Readonly<{ food: boolean; fuel: boolean }> => {
  const { supplied } = state.town ?? {}
  const isToday = supplied?.day === dayOf(timeOf(state, config), config)
  return {
    food: isToday && supplied.food === true,
    fuel: isToday && supplied.fuel === true,
  }
}

/** The kitchen with the pot full of soup that is done. */
const withSoup = (state: WholeState, config: Config): WholeState => {
  const kitchen = state.kitchen!
  const { steps } = config.recipes.soup
  const { soup: _, ...served } = kitchen.served ?? {}
  void _
  const { served: __, ...rest } = kitchen
  void __
  return {
    ...state,
    kitchen: {
      ...rest,
      ...(Object.keys(served).length > 0 && { served }),
      soup: Math.max(0, state.step - stepsIn(steps.at(-1)!.takes, config)),
      stage: { ...kitchen.stage, soup: steps.length - 1 },
    },
  }
}

const using = (
  town: Town,
  what: "food" | "fuel",
  day: number,
): Pick<Town, "stock" | "supplied"> => ({
  stock: { ...town.stock, [what]: town.stock[what] - 1 },
  supplied: {
    ...(town.supplied?.day === day && town.supplied),
    ...{ day, [what]: true },
  },
})

/** The inn once it has had of each what it needs in this step. */
export const stepSupplies = (state: WholeState, config: Config): WholeState => {
  const { town } = state
  if (!town) return state
  const { stock, supplied } = town
  if (stock.food === 0 && stock.fuel === 0 && !supplied) return state
  const now = timeOf(state, config)
  const day = dayOf(now, config)
  const isUp = minutesIntoDay(now, config) >= config.bedtime.wakeAt
  let next = state
  const had = suppliedToday(state, config)
  if (isUp && stock.food > 0 && !had.food && isKitchenOpen(state, config))
    next = {
      ...withSoup(next, config),
      town: { ...town, ...using(town, "food", day) },
    }
  if (isUp && stock.fuel > 0 && !had.fuel)
    next = { ...next, town: { ...town, ...using(next.town!, "fuel", day) } }
  return suppliedToday(next, config).fuel && isFireLow(next, config)
    ? { ...next, fire: { ...next.fire, fed: Math.floor(now), work: 0 } }
    : next
}
