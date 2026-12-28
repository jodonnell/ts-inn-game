import { inputOf, type Inputs } from "@/src/shared/sim/input"
import { isAsleep } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isDinnerOn, serveDinner, withDined, type Dish } from "@/src/sim/dinner"
import { isKitchenOpen } from "@/src/sim/kitchen"
import { withEarned } from "@/src/sim/money"
import { heldByEvents } from "./events/state"
import { heldIn } from "./held"
import { isForSomebody } from "./breakfast"
import { headsOf, isFed, portionsOf, withHad } from "./portions"
import type { Town, WholeState } from "./state"
import { takenOut } from "./storeroom"
import { dishFor, goodThingOf, larderFor } from "./tonight"

/*
 * Whether there is a hot dinner: once a day, as soon as there is a kitchen to cook it in. The
 * usual one and breakfast together use up a portion for each. What there is
 * for dinner: see tonight.ts. What a dinner is: see dinner.ts in src/sim.
 */

/** In minutes after midnight. */
export const DINNER = {
  at: 18 * 60 + 30,
  /** The first waits so long for a player to be there, as one is to see it. */
  waits: 20 * 60,
  /** It is there late if food comes late, but not later than this. */
  latest: 20 * 60 + 30,
}

/** What each guest leaves on the table for a feast, in dollars. */
export const FEAST = { pays: 15 }

/** Whether a player is there, and up. For who rests the day goes by at a glance. */
const isSeen = ({ players, town }: WholeState, inputs: Inputs): boolean =>
  players.some(
    ({ id, inBed }) =>
      inBed === undefined &&
      !town?.rests.includes(id) &&
      !inputOf(inputs, id).away,
  )

/** Whether there is any food for that day, and somebody to eat it. */
const canCook = (state: WholeState, config: Config): boolean =>
  isFed(state.town!, dayOf(timeOf(state, config), config)) ||
  (portionsOf(state.town!) > 0 && isForSomebody(state))

/** The town with what goes into it taken, which does for all. */
const withFood = (state: WholeState, dish: Dish, config: Config): Town => {
  const town = state.town!
  const day = dayOf(timeOf(state, config), config)
  const many = larderFor(state, config).takes[dish]
  const good = dish === "feast" ? goodThingOf(state) : null
  const rest = (good && takenOut(town, good)) || town
  return withHad(rest, "food", many, headsOf(state), day)
}

const isDue = (
  state: WholeState,
  /** It is still to be the first, and nobody is there to see it. */
  isWaiting: boolean,
  config: Config,
): boolean => {
  const { dinner } = state
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  if (minute < DINNER.at || minute >= DINNER.latest) return false
  if (dinner && dayOf(dinner.from, config) === dayOf(now, config)) return false
  if (!isKitchenOpen(state, config) || !canCook(state, config)) return false
  return !isWaiting || minute >= DINNER.waits
}

/** The inn after a step, with dinner on the table if it is time for that. */
export const stepDinners = (
  state: WholeState,
  inputs: Inputs,
  config: Config,
): WholeState => {
  const { town } = state
  if (!town) return state
  const isToCome = !town.hasDined
  const isFirst = isToCome && isSeen(state, inputs)
  if (!isDue(state, isToCome && !isFirst, config)) return state
  const dish = dishFor(state, config)
  const served = serveDinner(state, config, isFirst, dish)
  const fed = withFood(state, dish, config)
  // An inn that can do this can also be asked for a towel: see luxuries.ts.
  const first = { hasDined: true, luxuries: true } as const
  return { ...served, town: isFirst ? { ...fed, ...first } : fed }
}

/** Those who don't come down, as they are ill or can't sleep, have some brought to them. */
export const withDinnerBrought = (
  state: WholeState,
  config: Config,
): WholeState => {
  const { town, dinner } = state
  if (!town || !dinner || !isDinnerOn(state, config)) return state
  // Whom an event has do something else is busy with that.
  const busy = heldByEvents({ ...town.events, fever: undefined })
  const held = heldIn(town).filter((id) => !busy.includes(id))
  const isToHave = (guest: WholeState["guests"][number]) =>
    held.includes(guest.id) &&
    !isAsleep(guest) &&
    (guest.dined ?? -Infinity) < dinner.from
  if (!state.guests.some(isToHave)) return state
  const now = timeOf(state, config)
  return {
    ...state,
    guests: state.guests.map((guest) =>
      isToHave(guest) ? withDined(guest, dinner, now) : guest,
    ),
  }
}

/** The inn with what guests pay who have only now sat down to a feast, or had it brought to them. */
export const withFeastPaid = (
  before: WholeState["guests"],
  state: WholeState,
  config: Config,
): WholeState => {
  if (!state.guests.some(({ feasted }) => feasted !== undefined)) return state
  const had = new Map(before.map(({ id, feasted }) => [id, feasted]))
  const pay = state.guests.filter(
    ({ id, feasted }) => feasted !== undefined && feasted !== had.get(id),
  )
  if (pay.length === 0) return state
  const day = dayOf(timeOf(state, config), config)
  const earned = withEarned(state, pay.length * FEAST.pays, day)
  return { ...state, earned }
}
