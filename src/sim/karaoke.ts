import { dayOf, MINUTES_PER_DAY, MINUTES_PER_HOUR, timeOf } from "./clock"
import type { Config } from "./config"
import { withEarned } from "./money"
import type { GameState } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * The karaoke machine in the lobby. In the evening it takes in money for each hour, as long as
 * anybody stays at the inn to sing. It is silent on the first day, which has an ending of its
 * own. Whom it wakes is in racket.ts.
 */

type When = Pick<GameState, "step" | "playFrom" | "innOwns" | "guests">

/** Whether somebody sings at this time. */
export const isKaraokeOn = (state: When, config: Config): boolean => {
  const { innOwns, guests } = state
  if (!innOwns.includes("karaoke") || !guests.some(isStayingOn)) return false
  const { from, until } = config.innShop.karaoke
  const now = timeOf(state, config)
  const minute = now % MINUTES_PER_DAY
  return dayOf(now, config) > 0 && minute >= from && minute < until
}

/** What it takes in, at the end of each hour. */
export const stepKaraoke = (
  _: World,
  state: GameState,
  config: Config,
): Pick<GameState, "earned"> => {
  const { innOwns, guests, playFrom } = state
  const before = { innOwns, guests, playFrom, step: state.step - 1 }
  const now = timeOf(state, config)
  const hourOf = (minutes: number) => Math.floor(minutes / MINUTES_PER_HOUR)
  const isHourOver = hourOf(now) > hourOf(timeOf(before, config))
  if (!isHourOver || !isKaraokeOn(before, config)) return {}
  const { takes } = config.innShop.karaoke
  return { earned: withEarned(state, takes, dayOf(now, config)) }
}
