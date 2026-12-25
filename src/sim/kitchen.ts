import { todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * The kitchen, off the lobby. It is shut with boards until the inn has bought it, and
 * then open from the next day on, for good.
 */

/** What tells whether it is open. */
export type WhenBought = Pick<GameState, "kitchen" | "step" | "playFrom">

/** Whether it is open, which it is from the day on that it was bought for. */
export const isKitchenOpen = (state: WhenBought, config: Config): boolean =>
  state.kitchen !== null && todayOf(state, config) >= state.kitchen.opensOn
