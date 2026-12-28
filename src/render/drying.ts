import { minutesAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import { smooth } from "@/src/shared/render/easing"

/** How many minutes of the clock it takes to dry after the storm: until 11:30 AM. */
const DRIES_IN = 7 * 60

/**
 * How wet windows and eaves are, from 0 to 1: all of it through the storm, and less and
 * less through the morning after it. The step of play may be between two steps. A game with
 * weather of its own begins without that storm, and is dry.
 */
export const wetnessAt = (
  { weather }: Pick<GameState, "weather">,
  step: number,
  config: Config,
): number =>
  weather
    ? 0
    : 1 - smooth((minutesAt(step, config) - config.storm.over) / DRIES_IN)
