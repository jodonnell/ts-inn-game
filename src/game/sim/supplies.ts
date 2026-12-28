import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Town, WholeState } from "./state"

/*
 * What the inn has of the food and the water that somebody brought home. A box of either is a
 * day for everybody: it is used up in the morning, and whoever is there on a day without any
 * minds it.
 */

/** When on a day without they have had enough, in minutes after midnight. */
const ENOUGH_AT = 12 * 60

type Used = "food" | "water"

/** What it does to a guest if there was none of it on a day. */
const MINDS = [
  ["food", "hungry"],
  ["water", "thirsty"],
] as const satisfies readonly (readonly [Used, "hungry" | "thirsty"])[]

const isUp = (state: WholeState, config: Config): boolean =>
  minutesIntoDay(timeOf(state, config), config) >= config.bedtime.wakeAt

/** Whether a box of it was opened today. */
export const isSupplied = (
  state: WholeState,
  what: Used,
  config: Config,
): boolean => {
  const { supplied } = state.town ?? {}
  return (
    supplied?.day === dayOf(timeOf(state, config), config) &&
    supplied[what] === true
  )
}

/** Whether somebody is up on a day for which there is none of it. */
const isWithout = (state: WholeState, what: Used, config: Config): boolean =>
  isUp(state, config) &&
  state.town?.stock[what] === 0 &&
  !isSupplied(state, what, config)

export const hasNoFood = (state: WholeState, config: Config): boolean =>
  isWithout(state, "food", config)

export const isDry = (state: WholeState, config: Config): boolean =>
  isWithout(state, "water", config)

/** The guests who live here, once a morning has gone by without any food or water. */
const withMinding = (state: WholeState, config: Config): WholeState => {
  if (minutesIntoDay(timeOf(state, config), config) < ENOUGH_AT) return state
  return MINDS.reduce((now, [what, is]) => {
    if (!isWithout(now, what, config)) return now
    const minds = (guest: WholeState["guests"][number]) =>
      guest.room !== null && guest.plan !== "out" && !guest[is]
    if (!now.guests.some(minds)) return now
    return {
      ...now,
      guests: now.guests.map((guest) =>
        minds(guest) ? { ...guest, [is]: true } : guest,
      ),
    }
  }, state)
}

const using = (
  town: Town,
  what: Used,
  day: number,
): Pick<Town, "stock" | "supplied"> => ({
  stock: { ...town.stock, [what]: town.stock[what] - 1 },
  supplied: {
    ...(town.supplied?.day === day && town.supplied),
    ...{ day, [what]: true },
  },
})

/** The inn once a box of each has been opened for today. */
const withUsed = (state: WholeState, config: Config): WholeState => {
  if (!state.town || !isUp(state, config)) return state
  const day = dayOf(timeOf(state, config), config)
  return MINDS.reduce<WholeState>((now, [what]) => {
    const { town } = now
    if (!town || town.stock[what] === 0 || isSupplied(now, what, config))
      return now
    return { ...now, town: { ...town, ...using(town, what, day) } }
  }, state)
}

/** The inn after a step of living on what was brought home. */
export const stepSupplies = (state: WholeState, config: Config): WholeState =>
  withMinding(withUsed(state, config), config)
