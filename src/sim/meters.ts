import { isAsleep } from "./beds"
import { MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config, TimeRange, TraitId } from "./config"
import { soberedUp } from "./hangovers"
import { deal, numberIn } from "./random"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"

/*
 * What goes on inside guests, which players never see a number of. How much they want
 * a coffee is in coffee.ts, and how much to get out of their room in restless.ts. Here
 * is how tired they are. It rises while they are awake, faster from the evening of their trait on,
 * and falls while they sleep, at rates of their own. By day it stays a little below
 * what sends them to bed, so that even after a short night they get through it. So
 * each goes to bed and gets up at hours that fit them, a little different each day.
 *
 * A meter is kept as how high it was at some time and how it goes on from there.
 * So the state only changes as they fall asleep or wake.
 */

/** By how much a meter goes up in a minute while it rises, and down while it falls. */
export type Rates = Readonly<{ rises: number; falls: number }>

/**
 * How high something in a guest was at a time, in whole minutes since the game's
 * first midnight, and which way it goes from then on, at rates that stay theirs.
 */
export type Meter = Rates &
  Readonly<{ level: number; at: number; isFalling: boolean }>

/**
 * How high something was that only ever rises, until it is over: as for a coffee,
 * which one doesn't want any more once they have had it.
 */
export type Craving = Pick<Meter, "level" | "at" | "rises">

/** The rates that a guest has for good, drawn from what is usual for them. */
export const ratesIn = (
  { rises, falls }: Readonly<Record<keyof Rates, TimeRange>>,
  random: number,
): Readonly<{ rates: Rates; random: number }> => {
  const up = numberIn(rises, random)
  const down = numberIn(falls, up.random)
  return { rates: { rises: up.value, falls: down.value }, random: down.random }
}

/** How high a meter is at some time: from nothing to all of it. */
export const levelAt = (
  { level, at, rises, falls = 0, isFalling = false }: Craving & Partial<Meter>,
  now: number,
  full: number,
): number => {
  const minutes = Math.max(0, Math.floor(now) - at)
  return Math.min(
    full,
    Math.max(0, level + (isFalling ? -falls : rises) * minutes),
  )
}

type Someone = Pick<Guest, "trait" | "tired">
type Sleeper = Someone & Pick<Guest, "hungover">

/**
 * How many of the whole minutes between two times are within this part of a day, given
 * in minutes after its midnight. It may go on past the next one.
 */
export const minutesWithin = (
  part: TimeRange,
  from: number,
  to: number,
): number => {
  let minutes = 0
  const first = Math.floor(from / MINUTES_PER_DAY) - 1
  for (let day = first; day * MINUTES_PER_DAY < to; day += 1) {
    const midnight = day * MINUTES_PER_DAY
    const begins = Math.max(from, midnight + part.from)
    const ends = Math.min(to, midnight + part.to)
    minutes += Math.max(0, ends - begins)
  }
  return minutes
}

/** Somebody's evening, which goes on until the next day begins. */
const eveningOf = (
  { trait }: Someone,
  { traits, newDay }: Config,
): TimeRange => ({
  from: traits[trait].evening,
  to: MINUTES_PER_DAY + newDay,
})

/** How tired somebody is, if they go on as they are: asleep, or awake. */
export const tirednessAt = (
  guest: Someone,
  now: number,
  config: Config,
): number => {
  const { tired } = guest
  const { full, byDay, evening } = config.tiredness
  if (tired.isFalling) return levelAt(tired, now, full)
  const minutes = minutesWithin(
    ...([eveningOf(guest, config), tired.at, Math.floor(now)] as const),
  )
  const day = levelAt(tired, now - minutes, Math.max(tired.level, byDay))
  return Math.min(full, day + (tired.rises + evening) * minutes)
}

/** How tired somebody is after a cup of coffee: a little less, unless they are rested. */
export const refreshed = (
  guest: Someone,
  now: number,
  config: Config,
): Meter => {
  const level = tirednessAt(guest, now, config)
  const least = Math.min(level, config.tiredness.restedAt)
  return {
    ...guest.tired,
    ...{ level: Math.max(least, level - config.coffee.wakes) },
    at: Math.floor(now),
  }
}

/** When somebody who is awake will go to bed, in whole minutes. */
export const bedtimeOf = (guest: Someone, config: Config): number => {
  const { at } = guest.tired
  // They only get more tired, and nobody stays up for two days.
  let [early, late] = [at, at + 2 * MINUTES_PER_DAY]
  while (early < late) {
    const middle = Math.floor((early + late) / 2)
    const isTired =
      tirednessAt(guest, middle, config) >= config.tiredness.bedFrom
    if (isTired) late = middle
    else early = middle + 1
  }
  return late
}

/**
 * The guests at the end of a step. How tired each is goes the other way from when
 * they fall asleep on, and from when they wake. A hangover is over by its hour.
 */
export const turnMeters = (
  { step, playFrom, guests }: Pick<GameState, "step" | "playFrom" | "guests">,
  config: Config,
): GameState["guests"] => {
  const now = minutesAt(playStepAt({ step, playFrom }), config)
  return shared(
    guests,
    guests.map((each) => {
      const guest = soberedUp(each, now, config)
      const isFalling = isAsleep(guest)
      if (isFalling === guest.tired.isFalling) return guest
      const level = tirednessAt(guest, now, config)
      const at = Math.floor(now)
      const tired = { ...guest.tired, level, at, isFalling }
      return { ...guest, tired, ...(isFalling && { abed: true as const }) }
    }),
  )
}

/**
 * Whether somebody in the middle of their sleep has had enough of it to get up.
 * Who was woken needn't be quite as rested as who sleeps on, and who is hungover
 * sleeps all of it off.
 */
export const isRested = (
  guest: Sleeper,
  now: number,
  config: Config,
): boolean => {
  const { nearlyRestedAt } = config.tiredness
  const { restedAt } = guest.hungover ? config.hangover : config.tiredness
  const enough = guest.tired.isFalling ? restedAt : nearlyRestedAt
  return tirednessAt(guest, now, config) <= enough
}

/**
 * What a guest does in bed now if nobody bothers them. Who has got up to check
 * out stays up, however tired.
 */
export const restingAt = (
  guest: Someone & Pick<Guest, "abed" | "checkOutAt">,
  now: number,
  config: Config,
): "sleeping" | "reading" => {
  if (guest.checkOutAt !== undefined) return "reading"
  const isTired = tirednessAt(guest, now, config) >= config.tiredness.bedFrom
  return guest.abed || isTired ? "sleeping" : "reading"
}

/**
 * A secret trait for each of so many guests, drawn for the game. Nobody has the
 * same one as another before each is somebody's.
 */
export const traitsFor = (
  count: number,
  drawnBefore: number,
  { traits: all }: Config,
): Readonly<{ traits: readonly TraitId[]; random: number }> => {
  const ids = Object.keys(all) as TraitId[]
  const { dealt: traits, random } = deal(ids, count, drawnBefore)
  return { traits, random }
}
