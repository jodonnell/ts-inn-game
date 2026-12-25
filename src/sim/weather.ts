import { minutesAt } from "./clock"
import type { Config } from "./config"
import type { GameState } from "./state"
import { stormStrengthAt } from "./storm"

/*
 * How hard it rains: in the storm of the first day, see storm.ts, and on some later days,
 * see troubles.ts. The rain of those has no lightning of its own, and is no part of what
 * the storm does to the inn.
 */

type Weather = Pick<GameState, "troubles">

/**
 * How much of what falls on a later day does at some time, in minutes since the game's
 * first midnight, from 0 to 1.
 */
const shareAt = (
  falls: Readonly<{ from: number; until: number }> | undefined,
  now: number,
  { troubles }: Config,
): number => {
  if (!falls) return 0
  const { fades } = troubles.rain
  const since = Math.min(now - falls.from, falls.until - now) / fades
  const share = Math.min(1, Math.max(0, since))
  return share * share * (3 - 2 * share)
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
      config.troubles.rain.strength *
        shareAt(troubles.rain, minutesAt(playStep, config), config),
    )

/** How hard it snows at any step of play, from 0 to 1: on a freezing evening, see cold.ts. */
export const snowIn =
  ({ troubles }: Weather, config: Config) =>
  (playStep: number): number =>
    shareAt(troubles.cold, minutesAt(playStep, config), config)
