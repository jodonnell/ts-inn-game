import { isMinute, maybe, recordOf, type Is } from "./is"
import { MINUTES_PER_DAY, STEPS_PER_DAY, STEPS_PER_SECOND } from "./pace"
import { deal, randomBelow, seedOf } from "./random"

/*
 * The surges. Now and then the air gets bad everywhere at once, for less than a minute. It is
 * heard and seen coming. As the weather, whose seed they are drawn from, they are the same for
 * all, at the inn and in the street, and follow from the clock of the inn, so nothing of them is
 * ever stepped. What comes of one is up to each side.
 */

export type Surges = Readonly<{
  /** There are none before this, in minutes since the game's first midnight. */
  since: number
  /** One comes at this time, besides all others, to try that out. */
  brought?: number
}>

/** What there is of them in the weather. Without `surges` there are none. */
type Surging = Readonly<{ seed: number; surges?: Surges }>

export const SURGE = {
  /** So many steps before it one hears and sees it, */
  warns: 30 * STEPS_PER_SECOND,
  /** and it lasts for so many. */
  lasts: 40 * STEPS_PER_SECOND,
  /** One day in so many has one, */
  days: 3,
  /** all of it between these, in minutes after midnight. */
  ...{ from: 10 * 60, to: 22 * 60 },
} as const

const STEPS_PER_MINUTE = STEPS_PER_DAY / MINUTES_PER_DAY
/** The same in minutes of the clock. */
const WARNS = SURGE.warns / STEPS_PER_MINUTE
const LASTS = SURGE.lasts / STEPS_PER_MINUTE

/** When the one of a day begins, whoever is there for it, or null. */
const drawnOn = (seed: number, day: number): number | null => {
  const row = Math.floor(day / SURGE.days)
  const all = Array.from({ length: SURGE.days }, (_, i) => i)
  const { dealt } = deal(all, 1, seedOf(`${seed} surge ${row}`))
  if (dealt[0] !== day % SURGE.days) return null
  const [from, to] = [SURGE.from + Math.ceil(WARNS), SURGE.to - LASTS]
  const random = seedOf(`${seed} surge at ${day}`)
  const after = randomBelow(random, Math.floor(to - from) + 1).value
  return day * MINUTES_PER_DAY + from + after
}

/** The same, as it is asked for in every step and picture. */
const KNOWN = new Map<string, number | null>()
const MOST_KNOWN = 500
const knownOn = (seed: number, day: number): number | null => {
  const key = `${seed} ${day}`
  const known = KNOWN.get(key)
  if (known !== undefined) return known
  if (KNOWN.size >= MOST_KNOWN) KNOWN.clear()
  const at = drawnOn(seed, day)
  KNOWN.set(key, at)
  return at
}

/** When the surge of a day begins, in minutes since the game's first midnight, if it has one. */
export const surgeOn = (
  { seed, surges }: Surging,
  day: number,
): number | null => {
  if (!surges || day < 0) return null
  const { since, brought } = surges
  if (brought !== undefined && Math.floor(brought / MINUTES_PER_DAY) === day)
    return brought
  const at = knownOn(seed, day)
  // Nobody comes into the middle of one either.
  return at !== null && at - WARNS >= since ? at : null
}

/** Whether there is one, or one comes, and how much of that has gone by, from 0 to 1. */
export type SurgeNow = Readonly<{ is: "none" | "warns" | "on"; gone: number }>
const NONE: SurgeNow = { is: "none", gone: 0 }

export const surgeAt = (
  weather: Surging | undefined,
  now: number,
): SurgeNow => {
  if (!weather?.surges) return NONE
  const at = surgeOn(weather, Math.floor(now / MINUTES_PER_DAY))
  if (at === null || now < at - WARNS || now >= at + LASTS) return NONE
  return now < at
    ? { is: "warns", gone: (now - at + WARNS) / WARNS }
    : { is: "on", gone: (now - at) / LASTS }
}

/** The same weather with one that begins at a time. */
export const bringsSurge = <T extends Surging>(weather: T, at: number): T => ({
  ...weather,
  surges: { since: 0, ...weather.surges, brought: at },
})

/** Whether data from a friend's window says when there are any. */
export const isSurges: Is<Surges> = recordOf<Surges>({
  ...{ since: isMinute, brought: maybe(isMinute) },
})
