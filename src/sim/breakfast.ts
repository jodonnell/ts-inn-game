import { isAsleep } from "./beds"
import { MINUTES_PER_DAY, dayOf, minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isKitchenOpen, type WhenBought } from "./kitchen"
import { isBothered } from "./mice"
import { isWorkday } from "./purposes"
import {
  numberIn,
  randomBelow,
  seedOf,
  seedRandom,
} from "@/src/shared/sim/random"
import { addedOn, coursesOn } from "./menu"
import { COURSES, priceOf, SANDWICHES } from "./recipes"
import { shared } from "./shared"
import { withoutSaid } from "./speech"
import type {
  Breakfast,
  Course,
  GameState,
  Guest,
  Kitchen,
  Meal,
} from "./state"

/*
 * The breakfast of guests, once the kitchen is open. They order it for the next morning as
 * they go to bed, by a time: toast, eggs or both. They get up for it, and stay in their
 * room until it is there. Some time after it was due they give up on it, and mind. Once
 * there is something for it on the menu, who is in their room in the afternoon may order
 * supper for that evening, which goes the same way and is kept in the same place. How it
 * is made is in cooking.ts, and how it is brought in serving.ts.
 */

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

/** Whether somebody loves something, by what they are like. */
const loves = (
  { personality, trait }: Guest,
  course: Course,
  { recipes }: Config,
): boolean =>
  recipes[course].lovedBy.some((who) => who === personality || who === trait)

/** All that somebody can choose from on a day, and what they love as often as it is likelier. */
const dishesFor = (
  guest: Guest,
  onMenu: readonly Course[],
  config: Config,
): readonly (readonly Course[])[] =>
  config.dishes
    .filter(({ what }) => what.every((course) => onMenu.includes(course)))
    .flatMap(({ what, times = 1 }) => {
      const isLoved = what.some((course) => loves(guest, course, config))
      const length = times * (isLoved ? config.lovesTimes : 1)
      return Array.from({ length }, () => what)
    })

/** What they want beside it, of all that some have beside anything. */
const drawBeside = (
  guest: Guest,
  onMenu: readonly Course[],
  random: number,
  config: Config,
): Readonly<{ what: readonly Course[]; random: number }> =>
  COURSES.reduce<Readonly<{ what: readonly Course[]; random: number }>>(
    (sofar, course) => {
      const percent = config.beside[course]
      if (percent === undefined || !onMenu.includes(course)) return sofar
      const draw = randomBelow(sofar.random, 100)
      const wants =
        draw.value < percent ||
        (loves(guest, course, config) && draw.value < 2 * percent)
      return {
        what: wants ? [...sofar.what, course] : sofar.what,
        random: draw.random,
      }
    },
    { what: [], random },
  )

/** What a guest orders on a day for the next, if anything, and by when. */
const drawOrder = (
  guest: Guest,
  kitchen: Kitchen,
  day: number,
  random: number,
  config: Config,
): Readonly<{ breakfast?: Breakfast; random: number }> => {
  const { percent, by, byForWork, every } = config.breakfast
  const more = (what: "percent" | "later") =>
    addedOn(kitchen, what, day + 1, config)
  const wants = randomBelow(random, 100)
  if (wants.value >= percent + more("percent")) return { random: wants.random }
  const onMenu = coursesOn(kitchen, day + 1, config)
  const dishes = dishesFor(guest, onMenu, config)
  const dish = randomBelow(wants.random, dishes.length)
  const beside = drawBeside(guest, onMenu, dish.random, config)
  const goesToWork = isWorkday(guest, day + 1, config)
  const until = goesToWork ? byForWork : by.to + more("later")
  const times = { from: 0, to: Math.ceil((until - by.from) / every) }
  const time = numberIn(times, beside.random)
  const minute = by.from + every * time.value
  return {
    breakfast: {
      what: [...dishes[dish.value], ...beside.what],
      by: (day + 1) * MINUTES_PER_DAY + minute,
    },
    random: time.random,
  }
}

/** The minute of a day at which somebody thinks about supper, and what is drawn after that. */
const thinksOfSupper = ({ id }: Guest, day: number, { supper }: Config) =>
  numberIn(supper.orders, seedOf(`${id} supper ${day}`))

/** What a guest orders for supper in this step, if they are at home and want any. */
const supperOf = (
  guest: Guest,
  { kitchen, step, playFrom }: WhenBought,
  onMenu: readonly Course[],
  config: Config,
): Breakfast | undefined => {
  const { plan, abed, room, checksOut, hungover, outing } = guest
  const now = timeOf({ step, playFrom }, config)
  const day = dayOf(now, config)
  const minute = now - day * MINUTES_PER_DAY
  const { value: at, random } = thinksOfSupper(guest, day, config)
  const last = timeOf({ step: step - 1, playFrom }, config)
  if (minute < at || last - day * MINUTES_PER_DAY >= at) return undefined
  if (plan !== "stay" || abed || room === null) return undefined
  if (hungover || checksOut <= day) return undefined
  const wants = randomBelow(random, 100)
  if (wants.value >= addedOn(kitchen!, "supper", day, config)) return undefined
  const dishes = dishesFor(guest, onMenu, config)
  const dish = randomBelow(wants.random, dishes.length)
  const { until, last: latest } = config.supper
  const { every } = config.breakfast
  const wait = numberIn(until, dish.random)
  const due = at + wait.value
  const by =
    day * MINUTES_PER_DAY + Math.min(latest, every * Math.ceil(due / every))
  // They would rather go out than wait for it.
  if (outing && outing.at < by) return undefined
  const what = dishes[dish.value]
  if (!what.includes("sandwich")) return { what, by }
  const of = randomBelow(wait.random, SANDWICHES.length).value
  return { what, fillings: SANDWICHES[of], by }
}

/** All that there is for supper, while guests order it. */
const forSupper = (
  { kitchen }: WhenBought,
  now: number,
  config: Config,
): readonly Course[] => {
  const { from, to } = config.supper.orders
  const minute = minutesIntoDay(now, config)
  if (!kitchen?.menu || minute < from || minute > to) return []
  return coursesOn(kitchen, dayOf(now, config), config, "supper")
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
  config: Config,
): Guest => {
  if (!breakfast) return guest
  const { costs = 0, were = [] } = guest.ate ?? {}
  const price = priceOf(breakfast.what, config)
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
  const supper = forSupper(state, now, config)
  return shared(
    state.guests,
    state.guests.map((each) => {
      const guest = withoutSaid(each, SAID, state.step, config)
      const { id, breakfast } = guest
      if (breakfast)
        return !canHaveOrder(guest) || hasGivenUpOn(breakfast, now, config)
          ? givesUp(guest, state.step, config)
          : guest
      if (supper.length > 0) {
        const ordered = supperOf(guest, state, supper, config)
        if (ordered) return { ...guest, breakfast: ordered }
      }
      const was = before.find((one) => one.id === id)
      if (!isOrdering(was, guest, now, config)) return guest
      const drawn = drawOrder(
        guest,
        state.kitchen!,
        dayOf(now, config),
        random,
        config,
      )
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
