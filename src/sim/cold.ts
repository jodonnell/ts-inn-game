import { timeOf } from "./clock"
import type { Config } from "./config"
import { FIRE, isFireLow } from "./fire"
import { workAfter } from "./jobs"
import type { GameState } from "./state"

/*
 * A freezing evening on some later days, see troubles.ts. The fire in the lobby burns down
 * much faster in it.
 */

type Freezing = Pick<GameState, "step" | "playFrom" | "troubles">

/** Whether it freezes now. */
export const isCold = (state: Freezing, config: Config): boolean => {
  const { cold } = state.troubles
  const now = timeOf(state, config)
  return cold !== undefined && now >= cold.from && now < cold.until
}

/** When a fire counts as fed that is to burn for so many more minutes. */
const fedFor = (now: number, minutes: number, { fire }: Config): number =>
  Math.max(0, Math.floor(now) - fire.lasts + minutes)

/** The fire as it begins to freeze: it is soon low, however lately it was seen to. */
export const chilled = (state: GameState, config: Config): GameState => {
  const { firstLow } = config.troubles.cold
  const low = fedFor(timeOf(state, config), firstLow, config)
  const { fire } = state
  return { ...state, fire: { ...fire, fed: Math.min(fire.fed, low) } }
}

/** The fire after a step that began at `state`, by the ids of the jobs worked on. */
export const stepFire = (
  state: Freezing & Pick<GameState, "fire">,
  worked: readonly string[],
  now: number,
  config: Config,
): GameState["fire"] => {
  const { fire } = state
  if (!isFireLow(state, config)) return fire
  const work = workAfter(worked, FIRE, fire.work)
  if (work < config.fire.workSteps)
    return work === fire.work ? fire : { ...fire, work }
  const { lasts } = config.fire
  const burns = isCold(state, config) ? config.troubles.cold.fireLasts : lasts
  return { fed: fedFor(now, burns, config), work: 0 }
}
