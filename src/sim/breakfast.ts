import { isAsleep } from "./beds"
import { MINUTES_PER_DAY, dayOf, minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import { coursesOf } from "./cooking"
import type { LineId } from "./dialogue"
import { isKitchenOpen, type WhenBought } from "./kitchen"
import { isBothered } from "./mice"
import { isWorkday } from "./purposes"
import { numberIn, randomBelow, seedRandom } from "./random"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type { Breakfast, Dish, GameState, Guest, Meal } from "./state"

/*
 * The breakfast of guests, once the kitchen is open. They order it for the next morning as
 * they go to bed, by a time: toast, eggs or both. They get up for it, and stay in their
 * room until it is there. Some time after it was due they give up on it, and mind. How it
 * is made is in cooking.ts, and how it is brought in serving.ts.
 */

const DISHES: readonly Dish[] = ["toast", "eggs", "both"]

/** Whether somebody orders before they go to sleep now, if they want any. */
const isOrdering = (
  before: Guest | undefined,
  { plan, abed, room, hungover, breakfast }: Guest,
  now: number,
  config: Config,
): boolean =>
  abed === true &&
  !before?.abed &&
  plan === "stay" &&
  room !== null &&
  // Who comes home from a party wants to sleep.
  !hungover &&
  !breakfast &&
  minutesIntoDay(now, config) >= config.breakfast.ordersFrom

/** What a guest orders on a day for the next, if anything, and by when. */
const drawOrder = (
  guest: Guest,
  day: number,
  random: number,
  config: Config,
): Readonly<{ breakfast?: Breakfast; random: number }> => {
  const { percent, by, byForWork, every } = config.breakfast
  const wants = randomBelow(random, 100)
  if (wants.value >= percent) return { random: wants.random }
  const dish = randomBelow(wants.random, DISHES.length)
  const goesToWork = isWorkday(guest, day + 1, config)
  const until = goesToWork ? byForWork : by.to
  const times = { from: 0, to: Math.ceil((until - by.from) / every) }
  const time = numberIn(times, dish.random)
  const minute = by.from + every * time.value
  return {
    breakfast: {
      what: DISHES[dish.value],
      by: (day + 1) * MINUTES_PER_DAY + minute,
    },
    random: time.random,
  }
}

/** Whether somebody asleep is to get up for the breakfast that they have ordered. */
export const isUpForBreakfast = (
  { breakfast }: Pick<Guest, "breakfast">,
  now: number,
  config: Config,
): boolean =>
  breakfast !== undefined && now >= breakfast.by - config.breakfast.wakesBefore

/** Whether somebody is out of bed at night to eat what is there for it: see cheese.ts. */
export const isUpToEat = ({
  cheese,
  plan,
}: Readonly<{ cheese?: Guest["cheese"]; plan?: Guest["plan"] }>): boolean =>
  cheese !== undefined && (plan === "potter" || plan === "goUp")

/** Whether somebody is where they can wait for what they have ordered, or will be by then. */
export const canHaveOrder = (guest: Guest): boolean =>
  // Who has the manager's bed is home again by then: see brokenBed.ts.
  guest.plan === "stay" || guest.plan === "takesBed" || isUpToEat(guest)

/** Whether somebody has waited for it for so long that they give up on it. */
export const hasGivenUpOn = (
  { by }: Breakfast,
  now: number,
  config: Config,
): boolean => now >= by + config.breakfast.givesUpAfter

/**
 * Somebody whose order is done, as it was brought to them so, or never came. Only what they
 * got goes on their bill.
 */
export const withMeal = (
  { breakfast, ...guest }: Guest,
  meal: Meal,
  { breakfast: { prices } }: Config,
): Guest => {
  if (!breakfast) return guest
  const { costs = 0, were = [] } = guest.ate ?? {}
  const price = coursesOf(breakfast.what).reduce(
    (sum, course) => sum + prices[course],
    0,
  )
  const ate = {
    costs: meal === "none" ? costs : costs + price,
    were: were.includes(meal) ? were : [...were, meal],
  }
  return { ...guest, ate }
}

/** Somebody who gives up on it, and says so if they are there and at ease. */
const givesUp = (guest: Guest, since: number, config: Config): Guest => {
  const without = withMeal(guest, "none", config)
  const isQuiet =
    guest.plan !== "stay" || isAsleep(guest) || isBothered(guest.doing)
  return isQuiet
    ? without
    : { ...without, says: { line: "givesUpOnBreakfast", since } }
}

/** All that is said of breakfast by who isn't asked. */
const SAID = [
  ...(["lovesBreakfast", "breakfastIsBurnt", "breakfastIsLate"] as const),
  ...(["breakfastIsCold", "givesUpOnBreakfast"] as const),
] as const satisfies readonly LineId[]

/**
 * The guests at the end of a step, some of them with an order, and others without theirs,
 * as they have given up on it. `before` are those as the step began. The step in which they
 * go to sleep is as good as chance, so what they want is drawn from that, and changes nothing
 * else that is.
 */
export const stepBreakfast = (
  before: GameState["guests"],
  state: Pick<GameState, "guests"> & WhenBought,
  config: Config,
): GameState["guests"] => {
  if (!isKitchenOpen(state, config)) return state.guests
  const now = timeOf(state, config)
  let random = seedRandom(state.step)
  return shared(
    state.guests,
    state.guests.map((each) => {
      const guest = withoutSaid(each, SAID, state.step, config)
      const { id, breakfast } = guest
      if (breakfast)
        return !canHaveOrder(guest) || hasGivenUpOn(breakfast, now, config)
          ? givesUp(guest, state.step, config)
          : guest
      const was = before.find((one) => one.id === id)
      if (!isOrdering(was, guest, now, config)) return guest
      const drawn = drawOrder(guest, dayOf(now, config), random, config)
      random = drawn.random
      return drawn.breakfast ? { ...guest, breakfast: drawn.breakfast } : guest
    }),
  )
}

/** What somebody has ordered to a room. */
export type Order = Breakfast & Readonly<{ guest: string; room: string }>

/** All that is still to be brought to somebody, what is due first ahead. */
export const ordersIn = ({
  guests,
}: Pick<GameState, "guests">): readonly Order[] =>
  guests
    .flatMap(({ id, room, breakfast }) =>
      breakfast && room !== null ? [{ guest: id, room, ...breakfast }] : [],
    )
    .toSorted((one, other) => one.by - other.by)
