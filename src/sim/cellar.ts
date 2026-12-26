import { todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"

/*
 * The junk cellar, off the supply closet. Its door is stuck at first, and comes loose by
 * itself as a later day begins, for good. Only players go down there.
 */

/** Whether its door opens, which goes by the clock alone. */
export const isCellarOpen = (
  state: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean => todayOf(state, config) >= config.cellar.opensOn
