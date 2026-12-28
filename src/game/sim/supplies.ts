import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import {
  ENOUGH_AT,
  portionsOf,
  withHad,
  withoutAny,
  type Used,
} from "./portions"
import { isResident, withResident } from "./residents"
import type { WholeState } from "./state"

/*
 * What the inn has of the food and the water that somebody brought home. Water is handed out in
 * the morning, a portion for each. Food is set out: see breakfast.ts, and who lives here takes what
 * they didn't get of it as soon as there is some. Whoever has had none by noon minds it.
 */

/** What it does to somebody if there was none of it for them. */
const MINDS = [
  ["food", "hungry"],
  ["water", "thirsty"],
] as const satisfies readonly (readonly [Used, "hungry" | "thirsty"])[]

const isUp = (state: WholeState, config: Config): boolean =>
  minutesIntoDay(timeOf(state, config), config) >= config.bedtime.wakeAt
const isNoon = (state: WholeState, config: Config): boolean =>
  minutesIntoDay(timeOf(state, config), config) >= ENOUGH_AT

/** Whether somebody is up who has had none of it today, and there is none for them. */
const isWithout = (state: WholeState, what: Used, config: Config): boolean =>
  isUp(state, config) &&
  state.town !== undefined &&
  portionsOf(state.town, what) === 0 &&
  withoutAny(state, what, config).length > 0

export const hasNoFood = (state: WholeState, config: Config): boolean =>
  isWithout(state, "food", config)

export const isDry = (state: WholeState, config: Config): boolean =>
  isWithout(state, "water", config)

/** All who live here, once a morning has gone by without any food or water for them. */
const withMinding = (state: WholeState, config: Config): WholeState => {
  if (!isNoon(state, config)) return state
  return MINDS.reduce((now, [what, is]) => {
    if (!isWithout(now, what, config)) return now
    const without = withoutAny(now, what, config)
    const minds = (guest: WholeState["guests"][number]) =>
      without.includes(guest.id) && guest.plan !== "out" && !guest[is]
    const guests = now.guests.some(minds)
      ? now.guests.map((guest) =>
          minds(guest) ? { ...guest, [is]: true as const } : guest,
        )
      : now.guests
    const town = without.filter(isResident).reduce((all, who) => {
      const one = all.residents[who]!
      return one[is] ? all : withResident(all, who, { ...one, [is]: true })
    }, now.town!)
    return guests === now.guests && town === now.town
      ? now
      : { ...now, guests, town }
  }, state)
}

/** The inn once these have had a portion each, as far as there are any. */
const withPortions = (
  state: WholeState,
  [what, is]: (typeof MINDS)[number],
  who: readonly string[],
  config: Config,
): WholeState => {
  const had = who.slice(0, portionsOf(state.town!, what))
  if (had.length === 0) return state
  const day = dayOf(timeOf(state, config), config)
  const town = had.filter(isResident).reduce(
    (all, each) => {
      const { [is]: before, ...one } = all.residents[each]!
      return before ? withResident(all, each, one) : all
    },
    withHad(state.town!, what, had.length, had, day),
  )
  return { ...state, town }
}

/** The inn after a step of living on what was brought home. */
export const stepSupplies = (state: WholeState, config: Config): WholeState => {
  if (!state.town || !isUp(state, config)) return state
  const [food, water] = MINDS
  const drunk = withPortions(
    ...([state, water, withoutAny(state, "water", config), config] as const),
  )
  const hungry = isNoon(drunk, config)
    ? withoutAny(drunk, "food", config).filter(isResident)
    : []
  return withMinding(withPortions(drunk, food, hungry, config), config)
}
