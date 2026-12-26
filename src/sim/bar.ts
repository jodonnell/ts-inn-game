import { todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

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
