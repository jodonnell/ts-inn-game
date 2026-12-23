import { minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"
import type { Rect, RoomMap } from "./world"

/*
 * The fire in the stove of the lobby. It burns down some time after somebody has last
 * put wood on it, and stays low until somebody does so again, however long that takes.
 * No guest minds.
 */

/** The id of the job that it is. */
export const FIRE = "fire"

/** The stove of a room, if it has one. */
export const stoveIn = ({ furniture }: RoomMap): Rect | undefined =>
  furniture.find(({ kind }) => kind === "stove")

/** Whether it has burned down, and wants wood. */
export const isFireLow = (
  state: Pick<GameState, "step" | "playFrom" | "fire">,
  config: Config,
): boolean =>
  minutesAt(playStepAt(state), config) >= state.fire.fed + config.fire.lasts
