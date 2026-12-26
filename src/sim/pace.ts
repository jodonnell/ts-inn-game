import { dayOf, minutesIntoDay, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * From the second day on, what is new for players comes neither all at once nor hours apart.
 * That is a call, somebody who comes in or goes to the desk to check out, and whatever the
 * day brings. Of those, calls and new guests can wait a little while there is enough else,
 * and the next one comes sooner after long without any. So there is no more to do in all, only at
 * another time. What is to be a rush has its own rules: calls of who freezes or envies
 * somebody go ahead.
 */

type Paced = Pick<
  GameState,
  "step" | "playFrom" | "phone" | "troubles" | "bookings"
>

const isPaced = (now: number, config: Config) =>
  dayOf(now, config) >= config.pace.fromDay

/** When something is about to come of which the time is known. */
const comingUp = ({ troubles, bookings }: Paced): readonly number[] => [
  ...troubles.due.map(({ at }) => at),
  ...(bookings.call && bookings.call.room === undefined
    ? [bookings.call.at]
    : []),
  ...(bookings.kept && bookings.kept.guest === undefined
    ? [bookings.kept.at]
    : []),
]

/** Whether one more new thing now would be one too many within a short time. */
export const isCrowded = (
  state: Paced,
  now: number,
  config: Config,
): boolean => {
  if (!isPaced(now, config)) return false
  const { most, within } = config.pace
  const past = (state.phone.news ?? []).filter((at) => now - at < within)
  const next = comingUp(state).filter((at) => at > now && at - now < within)
  return past.length + next.length >= most
}

/** Whether nothing new has come for so long that the next can come now, or a while later. */
export const isQuiet = (
  { phone: { news = [] } }: Paced,
  now: number,
  config: Config,
  later = 0,
): boolean => {
  const { quiet, from, to } = config.pace
  const minute = minutesIntoDay(now, config)
  return (
    isPaced(now, config) &&
    news.length > 0 &&
    minute >= from &&
    minute < to &&
    now - news[news.length - 1] >= quiet + later
  )
}

/** The phone once it is known of so many more new things at this time. */
const withNews = (
  phone: GameState["phone"],
  count: number,
  now: number,
  config: Config,
): GameState["phone"] => {
  if (count === 0 || !isPaced(now, config)) return phone
  const more = Array.from({ length: count }, () => Math.floor(now))
  const news = [...(phone.news ?? []), ...more].slice(-config.pace.most)
  return { ...phone, news }
}

/** With the phone that has begun to ring, and what of the day has begun, in the last step. */
export const noteLast = (
  _: unknown,
  state: Paced,
  config: Config,
): Pick<GameState, "phone"> => {
  const { step, playFrom, phone, troubles } = state
  const now = timeOf(state, config)
  const before = timeOf({ step: step - 1, playFrom }, config)
  const began = troubles.due.filter(({ at }) => now >= at && before < at)
  const rings = phone.rings?.since === step ? 1 : 0
  return { phone: withNews(phone, began.length + rings, now, config) }
}

/** With who has come in since the step before, or is at the desk to check out. */
export const noteGuests = (
  before: Pick<GameState, "guests">,
  state: Paced & Pick<GameState, "guests">,
  config: Config,
): Pick<GameState, "phone"> => {
  const { guests, phone } = state
  if (guests === before.guests) return { phone }
  const isNew = ({ id, plan }: GameState["guests"][number]) => {
    const was = before.guests.find((each) => each.id === id)
    return !was || (plan === "checkOut" && was.plan !== plan)
  }
  const count = guests.filter(isNew).length
  return { phone: withNews(phone, count, timeOf(state, config), config) }
}

/** Whether the next guest who is due then comes in this step. */
export const isTimeToCome = (
  state: Paced & Pick<GameState, "noVacancy">,
  due: number,
  config: Config,
): boolean => {
  const now = timeAfter(state, config)
  const { later } = config.arrivals
  if (now >= due) return !isCrowded(state, now, config)
  return (
    // Else nearly all go by: see vacancy.ts.
    !state.noVacancy &&
    minutesIntoDay(now, config) >= later.comes.from &&
    isQuiet(state, now, config, config.pace.comesAfter)
  )
}
