import {
  dayOf,
  MINUTES_PER_DAY,
  minutesIntoDay,
  timeAfter,
  timeOf,
} from "./clock"
import type { Config } from "./config"
import { numberIn, randomBelow } from "./random"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { minutesToWalk } from "./ways"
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

/**
 * When somebody goes down for the train of a day, and when it leaves. It goes by how far
 * they have to the desk, so that all are there at nearly the same time.
 */
export const drawTrain = (
  { desk }: World,
  { place }: Guest,
  day: number,
  config: Config,
  drawnBefore: number,
): Readonly<{
  goes: Required<Pick<Guest, "checkOutAt" | "trainAt">>
  random: number
}> => {
  const { train } = config.troubles
  const midnight = day * MINUTES_PER_DAY
  const { value, random } = numberIn(train.early, drawnBefore)
  const walk = minutesToWalk(place, desk, config, train.speed)
  const goes = {
    checkOutAt: midnight + train.linesUp - value - walk,
    trainAt: midnight + train.leaves,
  }
  return { goes, random }
}

/** Whether a guest who takes a train has to go for it now, or has missed it. */
export const isTrainDue = ({ trainAt }: Guest, now: number): boolean =>
  trainAt !== undefined && now >= trainAt

/** A guest who has missed it before they were at the desk, and has time from then on. */
export const withoutTrain = ({ trainAt: _, ...guest }: Guest): Guest => {
  void _
  return guest
}
