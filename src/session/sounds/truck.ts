import { timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"

/** How far into the sound of the garbage truck the bin is knocked empty, in seconds. */
export const TRUCK_EMPTIES_AFTER = 8

/** Whether the garbage truck begins to be heard since the state before. */
export const isTruckHeard = (
  last: GameState,
  state: GameState,
  config: Config,
): boolean => {
  const { truckAt } = state.troubles
  if (truckAt === undefined) return false
  const ahead = TRUCK_EMPTIES_AFTER * config.stepsPerSecond
  const isDue = ({ step, playFrom }: GameState) =>
    timeOf({ step: step + ahead, playFrom }, config) >= truckAt
  return isDue(state) && !isDue(last)
}
