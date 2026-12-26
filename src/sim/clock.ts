import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { CONFIG, type Config } from "./config"
import type { GameState } from "./state"

export { MINUTES_PER_DAY }
export const MINUTES_PER_HOUR = 60

/** In order, from the day the game starts on. */
const WEEKDAYS = [
  ...(["friday", "saturday", "sunday", "monday"] as const),
  ...(["tuesday", "wednesday", "thursday"] as const),
] as const

/** In order, from the season the game starts in. */
const SEASONS = ["spring", "summer", "fall", "winter"] as const

type When = Pick<GameState, "step" | "playFrom">

export type Weekday = (typeof WEEKDAYS)[number]
export type Season = (typeof SEASONS)[number]

/** The time and date in the inn, for screens to put into words. */
export type Clock = Readonly<{
  /** From 0 to 23. */
  hour: number
  /** Whole minutes gone by in the hour. */
  minute: number
  weekday: Weekday
  season: Season
  /** The day of the season, from 1. */
  day: number
  /** How dark it is: 0 by day, 1 at night, and in between as it changes. */
  night: number
}>

/** The day of the week of a day, counted from the one the game starts on, which is 0. */
export const weekdayOf = (day: number): Weekday =>
  WEEKDAYS[day % WEEKDAYS.length]

/** How many minutes it is from one time of day to the next time it is another. */
const minutesUntil = (from: number, to: number) =>
  (to - from + MINUTES_PER_DAY) % MINUTES_PER_DAY

const darknessAt = (
  minuteOfDay: number,
  { nightStart, nightEnd, nightFade }: Config,
) => {
  const gone = minutesUntil(nightStart, minuteOfDay)
  const left = minutesUntil(minuteOfDay, nightEnd)
  const isNight = gone < minutesUntil(nightStart, nightEnd)
  return isNight ? Math.min(1, gone / nightFade, left / nightFade) : 0
}

/**
 * How many steps of play have run, which the clock and the storm go by: none
 * during the opening scene. `alpha` is how far a picture is past the state, in
 * steps.
 */
export const playStepAt = ({ step, playFrom }: When, alpha = 0): number =>
  playFrom === null ? 0 : step + alpha - playFrom

/** So many minutes of the clock in whole steps, as those are what is counted. */
export const stepsIn = (minutes: number, { stepsPerDay }: Config): number =>
  Math.round((minutes * stepsPerDay) / MINUTES_PER_DAY)

/** Minutes since the game's first midnight. */
export const minutesAt = (
  step: number,
  { stepsPerDay, startMinute }: Config,
): number =>
  // One division of whole numbers, so that no error builds up over the days.
  startMinute + (step * MINUTES_PER_DAY) / stepsPerDay

/**
 * Which day it is to those who are up, counted from the one the game starts on,
 * which is 0. Past midnight it is still the same one, until `newDay`.
 */
export const dayOf = (now: number, { newDay }: Config): number =>
  Math.floor((now - newDay) / MINUTES_PER_DAY)

/** What time it is in a state, in minutes since the game's first midnight. */
export const timeOf = (when: When, config: Config): number =>
  minutesAt(playStepAt(when), config)

/** And what time it is a step later. */
export const timeAfter = ({ step, playFrom }: When, config: Config): number =>
  timeOf({ step: step + 1, playFrom }, config)

/** Which day it is in a state: see `dayOf`. */
export const todayOf = (when: When, config: Config): number =>
  dayOf(timeOf(when, config), config)

/**
 * Minutes since the midnight that the day began with, to those who are up. Unlike the
 * time of day it goes on past the next midnight, until `newDay`.
 */
export const minutesIntoDay = (now: number, config: Config): number =>
  now - dayOf(now, config) * MINUTES_PER_DAY

/**
 * The time of day in minutes after midnight, with any part of a minute. The
 * step may be between two steps, for a picture that is.
 */
export const minuteOfDayAt = (step: number, config: Config = CONFIG) =>
  minutesAt(step, config) % MINUTES_PER_DAY

/**
 * The clock after some steps of play: see `playStepAt`. It isn't kept in the
 * state, as those say it all. After winter comes spring again, and the days of
 * the week just go on.
 */
export const clockAt = (step: number, config: Config = CONFIG): Clock => {
  const { startDay, daysPerSeason } = config
  const minutes = minutesAt(step, config)
  const days = Math.floor(minutes / MINUTES_PER_DAY)
  const minuteOfDay = minutes % MINUTES_PER_DAY
  const date = startDay - 1 + days
  return {
    hour: Math.floor(minuteOfDay / MINUTES_PER_HOUR),
    minute: Math.floor(minuteOfDay % MINUTES_PER_HOUR),
    weekday: weekdayOf(days),
    season: SEASONS[Math.floor(date / daysPerSeason) % SEASONS.length],
    day: (date % daysPerSeason) + 1,
    night: darknessAt(minuteOfDay, config),
  }
}
