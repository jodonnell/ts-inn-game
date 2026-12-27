import { dayOf, playStepAt, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { mayBegin } from "./disasters"
import { powerBack } from "./outage"
import { cutPower, isOutOfFuel, isPowerOut, isPulled } from "./power"
import type { GameState } from "./state"
import { rainIn, type Spell } from "./storm"

/*
 * What the weather of later days does to the inn, besides the mud: see mud.ts. A
 * thunderstorm can put the power out, once. The bill of the evening before tells of it.
 * How strong it is and when it strikes is in storm.ts, and what the storm of the first
 * day does in firstDay.ts and stormDamage.ts.
 */

/** What there is to be said of the weather of a day beforehand. */
export type Forecast = "rain" | "thunderstorm"

/** The weather of a day, counted as in `dayOf`, or null for nothing special. */
export const forecastFor = (day: number, config: Config): Forecast | null => {
  const spells = config.weather.filter(
    ({ from }) => dayOf(from, config) === day,
  )
  if (spells.length === 0) return null
  return spells.some(({ lightning }) => lightning) ? "thunderstorm" : "rain"
}

/** The rain that is planned for a day, the first of it, if there is any. */
export const rainOn = (day: number, config: Config): Spell | undefined =>
  config.weather.find(({ from }) => dayOf(from, config) === day)

/** Whether lightning is to put the power out now, and hasn't yet since it began to rain. */
const isPowerDue = (
  state: GameState,
  { from, clearsFrom, powerOut }: Spell,
  config: Config,
): boolean => {
  const { power, playFrom } = state
  if (!powerOut || isPowerOut(state)) return false
  const stepAt = (minute: number) =>
    stepsIn(minute - config.startMinute, config)
  if (playStepAt(state) >= stepAt(clearsFrom)) return false
  const wasOut =
    power !== null &&
    "back" in power &&
    playStepAt({ step: power.back, playFrom }) >= stepAt(from)
  return !wasOut && mayBegin(state, powerOut, config)
}

/** The same once it is time for the power to be back that failed in a séance: see seance.ts. */
const withLightsBack = (state: GameState, config: Config): GameState => {
  const { lightsBackAt, ...lit } = state
  if (!isPowerOut(state) || isOutOfFuel(state)) return lit
  return timeOf(state, config) >= lightsBackAt!
    ? { ...lit, ...powerBack(state, config) }
    : state
}

/** The state after a step of play, with what the weather does in it. */
export const stepWeather = (state: GameState, config: Config): GameState => {
  if (state.playFrom === null) return state
  if (config.weather.some((spell) => isPowerDue(state, spell, config)))
    return cutPower(state)
  if (state.lightsBackAt !== undefined) return withLightsBack(state, config)
  // Lightning goes on for as long as it is out, so it isn't to outlast the rain.
  // Fuses that somebody has pulled have nothing to do with that: see surpriseParty.ts.
  const isDry = rainIn(state, playStepAt(state), config) === 0
  const isStruck = isPowerOut(state) && !isPulled(state) && !isOutOfFuel(state)
  return isStruck && isDry ? { ...state, ...powerBack(state, config) } : state
}
