import {
  asked,
  firstWeather,
  STEPS_PER_MINUTE,
  type Weather,
  type Wet,
} from "@/src/shared/sim/weather"
import { minutesAt } from "@/src/sim/clock"
import type { Strike } from "@/src/shared/sim/lightning"
import { strikesWith } from "@/src/sim/lightning"
import { strikesFor } from "@/src/sim/storm"
import type { Config } from "@/src/sim/config"
import { FIRST_WEATHER, TOWN_CONFIG } from "./config"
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

/**
 * The lightning about now, in steps since the first midnight: that of the inn, where others
 * strike than the storm's own while the power is out. See lightning.ts in src/sim.
 */
export const strikesOut = (
  {
    step,
    weather,
    power = null,
  }: Pick<WholeState, "step" | "weather"> & Partial<Pick<WholeState, "power">>,
  config: Config = TOWN_CONFIG,
): readonly Strike[] =>
  strikesWith(
    strikesFor({ weather }, step, config),
    { step, power },
    config,
  ).map((strike) => ({
    ...strike,
    step: Math.round(minutesAt(strike.step, config) * STEPS_PER_MINUTE),
  }))

/** That of a new game: first as it has always been, and then its own. */
export const weatherFrom = (seed: number): Weather =>
  firstWeather(seed, FIRST_WEATHER.day, FIRST_WEATHER.spells)

/** The same game in weather that is always so from now on, to try that out. */
export const withWeather = (
  state: WholeState,
  what: "dry" | Wet,
): WholeState => ({
  ...state,
  weather: asked(state.weather?.seed ?? 0, what, nowOf(state)),
})
