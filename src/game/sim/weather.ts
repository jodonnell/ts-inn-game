import { minutesAt } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { TOWN_CONFIG } from "./config"
import type { WholeState } from "./state"

/*
 * The weather that games with something outside begin with: see src/shared/sim/weather.ts for
 * how it goes on.
 */

/**
 * What time it is by the clock that the weather goes by, in minutes since the game's first
 * midnight, a part of a step later. It is that of the inn, and goes on while all are out, also
 * on the first trip and on a stroll, on which nothing else at the inn does.
 */
export const nowOf = (
  { step }: Pick<WholeState, "step">,
  ahead = 0,
  config: Config = TOWN_CONFIG,
): number => minutesAt(step + ahead, config)
