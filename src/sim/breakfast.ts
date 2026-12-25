import { MINUTES_PER_DAY, dayOf, minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import { isKitchenOpen, type WhenBought } from "./kitchen"
import { isWorkday } from "./purposes"
import { numberIn, randomBelow, seedRandom } from "./random"
import { shared } from "./shared"
import type { Breakfast, Dish, GameState, Guest } from "./state"

/*
 * The breakfast of guests, once the kitchen is open. They order it for the next morning as
 * they go to bed, by a time: toast, eggs or both. They get up for it, and stay in their
 * room until it is there. Some time after it was due they give up on it.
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

/** Whether somebody has waited for it for so long that they give up on it. */
export const hasGivenUpOn = (
  { by }: Breakfast,
  now: number,
  config: Config,
): boolean => now >= by + config.breakfast.givesUpAfter

const withoutOrder = ({ breakfast: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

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
    state.guests.map((guest) => {
      const { id, breakfast, plan } = guest
      if (breakfast)
        return plan !== "stay" || hasGivenUpOn(breakfast, now, config)
          ? withoutOrder(guest)
          : guest
      const was = before.find((each) => each.id === id)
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
