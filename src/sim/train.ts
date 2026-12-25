import { dayOf, minutesIntoDay, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { randomBelow } from "./random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * The train that all who leave on some later days want to be on. Whether there is one is
 * drawn on the evening before, for the report of that evening to warn of it.
 */

/** Who leaves on a day, as far as one can tell before it. */
export const leavingOn = (
  { guests }: Pick<GameState, "guests">,
  day: number,
): readonly Guest[] =>
  guests.filter((guest) => isStayingOn(guest) && guest.checksOut === day)

/** What goes wrong by the end of a step, in which a train may be drawn for tomorrow. */
export const stepTrain = (
  _: World,
  state: Pick<GameState, "step" | "playFrom" | "guests" | "troubles">,
  config: Config,
): Pick<GameState, "troubles"> => {
  const { troubles } = state
  const { fromDay, train } = config.troubles
  const now = timeAfter(state, config)
  const tomorrow = dayOf(now, config) + 1
  const isEvening = (at: number) =>
    minutesIntoDay(at, config) >= config.bedtime.from
  if (!isEvening(now) || isEvening(timeOf(state, config))) return { troubles }
  // A day that is drawn already, as in tests, stays as it is.
  if (tomorrow < fromDay || troubles.day >= tomorrow) return { troubles }
  if (leavingOn(state, tomorrow).length < train.atLeast) return { troubles }
  const { value, random } = randomBelow(troubles.random, 100)
  const isThere = value < train.percent
  return {
    troubles: { ...troubles, random, ...(isThere && { trainOn: tomorrow }) },
  }
}
