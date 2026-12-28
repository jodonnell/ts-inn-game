import { todayOf } from "./clock"
import type { Config } from "./config"
import type { GameState, Kitchen } from "./state"

/*
 * The kitchen, off the lobby. It is shut with boards until the inn has bought it, and
 * then open from the next day on, for good.
 */

/** What tells whether it is open, or the bar beside it: see bar.ts. */
export type WhenBought = Pick<
  GameState,
  "kitchen" | "bar" | "step" | "projects"
>

/** Whether it is open, which it is from the day on that it was bought for. */
export const isKitchenOpen = (state: WhenBought, config: Config): boolean =>
  state.kitchen !== null && todayOf(state, config) >= state.kitchen.opensOn

/** Whether one can go in: also while it is still being built. */
export const canEnterKitchen = (state: WhenBought, config: Config): boolean =>
  isKitchenOpen(state, config) || state.projects?.kitchen !== undefined

/** The id of the job that washing up is. */
export const DISHES = "dishes"

/** The id of the job that a glass of juice is: see pressing.ts. */
export const PRESSING = "juice"

/** How many steps of work a glass takes. */
export const stepsToPress = ({ recipes }: Config): number => {
  const { begins } = recipes.juice
  return typeof begins === "object" && "workSteps" in begins
    ? begins.workSteps
    : 0
}

/** The kitchen with one more tray that somebody in a room eats from. */
export const withEater = (
  kitchen: Kitchen,
  tray: string,
  room: string,
  now: number,
  { breakfast }: Config,
): Kitchen => ({
  ...kitchen,
  eaten: {
    ...kitchen.eaten,
    [tray]: { room, until: Math.floor(now) + breakfast.eats },
  },
})

/** With one less of those that were washed up. */
export const withoutWashed = ({ rack = 0, ...kitchen }: Kitchen): Kitchen =>
  rack > 1 ? { ...kitchen, rack: rack - 1 } : kitchen

/** With one more to be washed up. */
export const withToWash = (kitchen: Kitchen): Kitchen => ({
  ...kitchen,
  sink: (kitchen.sink ?? 0) + 1,
})
