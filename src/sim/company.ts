import { dayOf, minutesIntoDay, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * What is harder while two or more players are there: guests call more often, and lose
 * patience sooner. It goes by who is there in each step, so nothing of it is kept, and
 * nothing jumps as a friend comes or goes.
 */

type Company = Pick<GameState, "players" | "step" | "playFrom">

/** Whether it is harder now, for two who play. Whose window is gone doesn't count. */
export const isForTwo = (state: Company, config: Config): boolean =>
  state.players.filter(({ away }) => !away).length > 1 &&
  todayOf(state, config) >= config.forTwo.fromDay

/**
 * Whether one more guest calls in this step than would for one player: every so often in
 * the time in which calls come, and at another time each day.
 */
export const isExtraCall = (state: Company, config: Config): boolean => {
  if (!isForTwo(state, config)) return false
  const { comes } = config.phone
  const { callsEvery, laterEachDay } = config.forTwo
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  if (minute < comes.from || minute >= comes.to) return false
  const since = minute - comes.from
  const at = (dayOf(now, config) * laterEachDay) % callsEvery
  const perStep = (24 * 60) / config.stepsPerDay
  return (since - at + callsEvery) % callsEvery < perStep
}
