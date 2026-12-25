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

/** The rain of a later day at some time, in minutes since the game's first midnight. */
const rainAt = (
  { rain, stormIn }: GameState["troubles"],
  now: number,
  { troubles }: Config,
): number => {
  if (!rain) return 0
  const { fades } = troubles.rain
  const strength = stormIn ? 1 : troubles.rain.strength
  const since = Math.min(now - rain.from, rain.until - now) / fades
  const share = Math.min(1, Math.max(0, since))
  return strength * share * share * (3 - 2 * share)
}

/**
 * Whether it storms on a day on which nobody goes out for that, but to work: see
 * stormIn.ts. It is over once the storm is.
 */
export const isStormedIn = (
  { troubles: { stormIn, rain } }: Weather,
  now: number,
): boolean =>
  stormIn !== undefined &&
  rain !== undefined &&
  now >= rain.from &&
  now < rain.until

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
