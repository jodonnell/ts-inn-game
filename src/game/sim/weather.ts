import type { AnyState } from "@/src/shared/sim/state"
import { MINUTES_PER_DAY, STEPS_PER_DAY } from "@/src/shared/sim/pace"

/** The game begins at six in the morning. */
const START_MINUTE = 6 * 60

/**
 * What time it is by the clock that the weather goes by, in minutes since the game's first
 * midnight, a part of a step later. See src/shared/sim/weather.ts for how it goes on.
 */
export const nowOf = ({ step }: Pick<AnyState, "step">, ahead = 0): number =>
  // One division of whole numbers, so that no error builds up over the days.
  START_MINUTE + ((step + ahead) * MINUTES_PER_DAY) / STEPS_PER_DAY
