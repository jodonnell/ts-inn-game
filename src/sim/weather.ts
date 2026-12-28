import { stepsIn, todayOf } from "./clock"
import type { Config } from "./config"
import { isLoose } from "./mice"
import { powerBack } from "./outage"
import { cutPower, isOutOfFuel, isPowerOut } from "./power"
import { isNewWithoutRoom } from "./standing"
import type { GameState } from "./state"
import type { Weather } from "@/src/shared/sim/weather"
import { rainIn, spellsOf, type Spell } from "./storm"

/*
 * What the weather of later days does to the inn, besides the mud: see mud.ts. A
 * thunderstorm can put the power out, once. The bill of the evening before tells of it.
 * How strong it is and when it strikes is in storm.ts, and what the storm of the
 * first day does in stormDamage.ts.
 */

/** What there is to be said of the weather of a day beforehand. */
export type Forecast = "rain" | "thunderstorm"

/** The weather of a day, counted as in `dayOf`, or null for nothing special. */
export const forecastFor = (
  day: number,
  config: Config,
  weather?: Weather,
): Forecast | null => {
  const spells = spellsOf(weather, day, config)
  if (spells.length === 0) return null
  return spells.some(({ lightning }) => lightning) ? "thunderstorm" : "rain"
}

/** The rain that is planned for a day, the first of it, if there is any. */
export const rainOn = (
  day: number,
  config: Config,
  weather?: Weather,
): Spell | undefined => spellsOf(weather, day, config)[0]

/** What else goes wrong now, and isn't dealt with yet: so many things of these two. */
const goneWrong = ({ mice, guests }: GameState): number =>
  Number(Object.values(mice).some(isLoose)) +
  // Who has been promised a room waits for it as long as it takes.
  Number(
    guests.some((guest) => isNewWithoutRoom(guest) && guest.answer !== "given"),
  )

/** Whether lightning is to put the power out now, and hasn't yet since it began to rain. */
const isPowerDue = (
  state: GameState,
  { from, clearsFrom, powerOut }: Spell,
  config: Config,
): boolean => {
  const { power } = state
  if (!powerOut || isPowerOut(state)) return false
  const stepAt = (minute: number) =>
    stepsIn(minute - config.startMinute, config)
  const now = state.step
  if (now >= stepAt(clearsFrom)) return false
  const wasOut = power !== null && "back" in power && power.back >= stepAt(from)
  if (wasOut || now < stepAt(powerOut.from)) return false
  // Slow players get all of it, but never all at once.
  return goneWrong(state) <= (now >= stepAt(powerOut.by) ? 1 : 0)
}

/** The state after a step of play, with what the weather does in it. */
export const stepWeather = (state: GameState, config: Config): GameState => {
  const spells = spellsOf(state.weather, todayOf(state, config), config)
  if (spells.some((spell) => isPowerDue(state, spell, config)))
    return cutPower(state)
  // Lightning goes on for as long as it is out, so it isn't to outlast the rain.
  const isDry = rainIn(state, state.step, config) === 0
  const isStruck = isPowerOut(state) && !isOutOfFuel(state)
  return isStruck && isDry ? { ...state, ...powerBack(state, config) } : state
}
