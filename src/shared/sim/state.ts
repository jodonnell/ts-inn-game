import type { Weather } from "./weather"

/** What the state of any game has, for it to be run, shown and sent. */
export type AnyState = Readonly<{
  /** Counts the steps, from 0. */
  step: number
  /** The step from which on it is played, or null during an opening scene. */
  playFrom: number | null
  players: readonly Readonly<{ id: string }>[]
  /**
   * So many steps more have gone by than `step` counts, or fewer if it is below zero, where
   * what `step` counts goes on slower or faster than the game. It is missing if none.
   */
  ahead?: number
  /** That of all there is, inside and out, where the game has any: see weather.ts. */
  weather?: Weather
}>

/** How many steps have gone by. Unlike `step`, it is one more after each. */
export const momentOf = ({
  step,
  ahead = 0,
}: Pick<AnyState, "step" | "ahead">): number => step + ahead
