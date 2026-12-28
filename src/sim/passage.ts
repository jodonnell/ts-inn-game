import { isBarOpen } from "./bar"
import type { Config } from "./config"
import { canEnterKitchen, type WhenBought } from "./kitchen"

/*
 * The passage in front of the lobby, with the doors of what the inn has bought off it. It is
 * shut with boards for as long as there is nothing to go to there.
 */

/** Whether it is open, which it is as soon as anything off it is. */
export const isPassageOpen = (state: WhenBought, config: Config): boolean =>
  canEnterKitchen(state, config) || isBarOpen(state, config)
