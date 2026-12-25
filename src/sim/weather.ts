import { minutesAt, timeOf } from "./clock"
import type { Config } from "./config"
import { numberIn } from "./random"
import type { GameState } from "./state"
import { stormStrengthAt } from "./storm"
import type { World } from "./world"

/*
 * How hard it rains: in the storm of the first day, see storm.ts, and on some later days,
 * see troubles.ts. The rain of those has no lightning of its own, and is no part of what
 * the storm does to the inn.
 */

type Weather = Pick<GameState, "troubles">

/** The state as it begins to rain on a later day. */
export const startRain = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const from = Math.floor(timeOf(state, config))
  // As good as by chance
  const { value } = numberIn(config.troubles.rain.lasts, state.step)
  const rain = { from, until: from + value }
  return { ...state, troubles: { ...state.troubles, rain } }
}

/** The rain of a later day at some time, in minutes since the game's first midnight. */
const rainAt = (
  { rain }: GameState["troubles"],
  now: number,
  { troubles }: Config,
): number => {
  if (!rain) return 0
  const { fades, strength } = troubles.rain
  const since = Math.min(now - rain.from, rain.until - now) / fades
  const share = Math.min(1, Math.max(0, since))
  return strength * share * share * (3 - 2 * share)
}

/**
 * How hard it rains at any step of play on the day of a state, from 0, not at all, to 1, as
 * in the storm. The step may be between two steps.
 */
export const weatherIn =
  ({ troubles }: Weather, config: Config) =>
  (playStep: number): number =>
    Math.max(
      stormStrengthAt(playStep, config),
      rainAt(troubles, minutesAt(playStep, config), config),
    )
