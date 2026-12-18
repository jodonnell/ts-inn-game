import { CONFIG, type Config } from "./config"

const MINUTES_PER_HOUR = 60
const MINUTES_PER_DAY = 24 * MINUTES_PER_HOUR

/** In order, from the day the game starts on. */
const WEEKDAYS = [
  ...(["friday", "saturday", "sunday", "monday"] as const),
  ...(["tuesday", "wednesday", "thursday"] as const),
] as const

/** In order, from the season the game starts in. */
const SEASONS = ["spring", "summer", "fall", "winter"] as const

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
 * The clock after some steps of the game. It isn't kept in the state, as the
 * step says it all. After winter comes spring again, and the days of the week
 * just go on.
 */
export const clockAt = (step: number, config: Config = CONFIG): Clock => {
  const { stepsPerDay, startMinute, startDay, daysPerSeason } = config
  // One division of whole numbers, so that no error builds up over the days.
  const minutes = startMinute + (step * MINUTES_PER_DAY) / stepsPerDay
  const days = Math.floor(minutes / MINUTES_PER_DAY)
  const minuteOfDay = minutes % MINUTES_PER_DAY
  const date = startDay - 1 + days
  return {
    hour: Math.floor(minuteOfDay / MINUTES_PER_HOUR),
    minute: Math.floor(minuteOfDay % MINUTES_PER_HOUR),
    weekday: WEEKDAYS[days % WEEKDAYS.length],
    season: SEASONS[Math.floor(date / daysPerSeason) % SEASONS.length],
    day: (date % daysPerSeason) + 1,
    night: darknessAt(minuteOfDay, config),
  }
}
