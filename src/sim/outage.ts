import type { Config } from "./config"
import { workAfter } from "./jobs"
import { goesOn } from "./laundry"
import { FUSES, isPowerOut, workOnFuses } from "./power"
import type { GameState } from "./state"

/*
 * What goes on while the power is out, see power.ts, until somebody has seen to the fuse
 * box.
 */

type Electric = Pick<GameState, "step" | "playFrom" | "power" | "laundry">

/**
 * The power at the end of a step, given the ids of the jobs worked on, and what runs on
 * it.
 */
export const stepPower = (
  after: Electric,
  worked: readonly string[],
  config: Config,
): Pick<GameState, "power" | "laundry"> => {
  const { step, power, laundry } = after
  if (!isPowerOut(after)) return { power, laundry }
  const before = workOnFuses(after)
  const work = workAfter(worked, FUSES, before)
  if (work >= config.power.workSteps)
    return { power: { back: step }, laundry: goesOn(after, config) }
  return { power: work === before ? power : { ...power!, work }, laundry }
}
