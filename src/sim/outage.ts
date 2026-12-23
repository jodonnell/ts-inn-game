import type { Config } from "./config"
import { workAfter } from "./jobs"
import { FUSES, isPowerOut, workOnFuses } from "./power"
import type { GameState } from "./state"

/*
 * What goes on while the power is out, see power.ts, until somebody has seen to the fuse
 * box.
 */

/** The power at the end of a step, given the ids of the jobs worked on. */
export const stepPower = (
  after: Pick<GameState, "step" | "power">,
  worked: readonly string[],
  config: Config,
): GameState["power"] => {
  const { step, power } = after
  if (!isPowerOut(after)) return power
  const before = workOnFuses(after)
  const work = workAfter(worked, FUSES, before)
  if (work >= config.power.workSteps) return { back: step }
  return work === before ? power : { ...power!, work }
}
