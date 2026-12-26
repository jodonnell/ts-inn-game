import { minutesIntoDay, todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState, Player } from "./state"
import { roomAt, type World } from "./world"

/*
 * The bar, off the passage in front of the lobby. It is shut with boards until the inn has
 * bought it, and then open from the next day on, for good. A game without it, as all were
 * before there was one to buy, has nothing of it in its state.
 */

/** What tells whether it is open. */
export type BarBought = Pick<GameState, "bar" | "step" | "playFrom">

/** Whether it is open, which it is from the day on that it was bought for. */
export const isBarOpen = (state: BarBought, config: Config): boolean =>
  state.bar !== undefined && todayOf(state, config) >= state.bar.opensOn

/** Whether it is the time of day at which guests come there. */
export const isBarTime = (now: number, config: Config): boolean => {
  const { opens, closes } = config.bar
  const minute = minutesIntoDay(now, config)
  return minute >= opens && minute < closes
}

/** Whether a seat, by its id, is one of the bar. */
export const isBarSeat = (
  { barSeats = [] }: World,
  id: string | undefined,
): boolean => id !== undefined && barSeats.some((seat) => seat.id === id)

/** The players who are in the bar, and up. */
export const whoIsInBar = (
  world: World,
  { players }: Pick<GameState, "players">,
): readonly Player[] =>
  players.filter(
    ({ place, inBed, away }) =>
      inBed === undefined && !away && roomAt(world, place) === world.bar,
  )
