import type { GameState } from "../state"
import { underWay } from "./deeds"

/*
 * On which days Lyle turns up for the sake of his story with Sally. On all others he can't be
 * relied on: see handyman.ts.
 */

/** Whether he has to come, or not, on a day, if a story says so. */
export const turnsUpFor = (
  state: Pick<GameState, "stories" | "troubles">,
  day: number,
): "surely" | "never" | undefined => {
  const { due, day: drawn } = state.troubles
  const beat = drawn === day && due.find(({ id }) => id.startsWith("sally-"))
  if (beat) return beat.id === "sally-2" ? "never" : "surely"
  // The day after that he has something to say.
  const mourns = underWay(state, "sally-2")
  return mourns && mourns.day + 1 === day ? "surely" : undefined
}
