import { dayOf, MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import type { TimeRange } from "./config/ranges"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import type { GameState, Troubles } from "./state"
import { forecastFor, rainOn } from "./weather"
import type { World } from "./world"

/*
 * How a later day picks what it brings, out of a list of any length: laterEvents.ts has
 * that of the game. Nothing comes again before the rest was seen, and a day has two of
 * them if two fit.
 */

/** Something that a later day may bring: all that there is to say of when it does. */
export type LaterEvent = Readonly<{
  /** What it is called in the state, in saves and when it is asked for. */
  id: string
  /** The first day on which it may come, counted from the first of the game, which is 0. */
  fromDay: number
  /**
   * From when until when it may begin, in minutes after midnight. What comes at night goes
   * on past 24 * 60, up to the `newDay` after. Or it comes only on a day for which rain or
   * thunder is planned, so many minutes after that has begun.
   */
  comes: TimeRange | Readonly<{ inRain: TimeRange }>
  /** Those that are never on the same day. Either of two may say so. */
  notWith?: readonly string[]
  /** It never comes on a day for which rain or thunder is planned: see weather.ts. */
  dry?: true
  /** The state as it begins, at the end of a step. It sees to its own end. */
  start: (world: World, state: GameState, config: Config) => GameState
  /** What a game needs that begins shortly before it, to try it out: see laterDay.ts. */
  tryOut?: Readonly<{
    /**
     * It begins so many minutes of the clock before the event, if not the usual ones, or
     * after it if that is less than none, for one whose first hours have little to see, or after it if less than 0.
     */
    before?: number
    /** Changes the inn as that game begins, such as who stays in it. */
    prepare?: (world: World, state: GameState, config: Config) => GameState
  }>
}>

/** What is drawn for a day, and what the next one goes by. */
export type Drawn = Pick<Troubles, "random" | "seen" | "due">

const canGoTogether = (one: LaterEvent, other: LaterEvent): boolean =>
  one.id !== other.id &&
  !one.notWith?.includes(other.id) &&
  !other.notWith?.includes(one.id)

/** When it may begin on a day, if at all: the first of them has none before its hour. */
const timesOn = (
  times: TimeRange,
  day: number,
  { troubles }: Config,
): TimeRange | null => {
  if (day > troubles.fromDay) return times
  const from = Math.max(times.from, troubles.fromTime)
  return from < times.to ? { ...times, from } : null
}

/** Whether a day has a time for it, and the weather that is planned lets it come then. */
const suits = (
  { dry, comes }: LaterEvent,
  day: number,
  config: Config,
): boolean => {
  const isDry = forecastFor(day, config) === null
  if ("inRain" in comes) return !isDry
  return timesOn(comes, day, config) !== null && (isDry || !dry)
}

/** Whether an event can't come on a day, as it only comes in rain and none is planned. */
export const needsRainOn = (
  events: readonly LaterEvent[],
  id: string,
  day: number,
  config: Config,
): boolean =>
  forecastFor(day, config) === null &&
  "inRain" in events.find((each) => each.id === id)!.comes

/** The first day on which an event may come. */
export const firstDayOf = (
  events: readonly LaterEvent[],
  id: string,
  config: Config,
): number => {
  const event = events.find((each) => each.id === id)!
  let day = event.fromDay
  // The weather is only planned for so many days, and only the first begins late.
  const last = Math.max(
    config.troubles.fromDay + 1,
    ...config.weather.map(({ from }) => dayOf(from, config)),
  )
  while (day <= last && !suits(event, day, config)) day += 1
  return day
}

/** Draws one of these, each as likely as the others. */
const drawOne = (
  events: readonly LaterEvent[],
  drawnBefore: number,
): Readonly<{ event: LaterEvent | undefined; random: number }> => {
  if (events.length === 0) return { event: undefined, random: drawnBefore }
  const { value, random } = randomBelow(drawnBefore, events.length)
  return { event: events[value], random }
}

/** What the time of an event is counted from on a day, and when it comes after that. */
const timesOf = (
  { id, comes }: LaterEvent,
  day: number,
  config: Config,
): Readonly<{ from: number; comes: TimeRange }> => {
  if (!("inRain" in comes))
    return {
      from: day * MINUTES_PER_DAY,
      // One that was asked for may have none of its times on that day.
      comes: timesOn(comes, day, config) ?? comes,
    }
  const rain = rainOn(day, config)
  if (!rain)
    throw new RangeError(`No rain is planned for day ${day}, for ${id}`)
  return { from: rain.from, comes: comes.inRain }
}

/** With one more event on a day, at a time that is drawn. */
const withEvent = (
  { random, seen, due }: Drawn,
  event: LaterEvent,
  day: number,
  config: Config,
): Drawn => {
  const { id } = event
  const { from: begins, comes } = timesOf(event, day, config)
  const drawn = numberIn(comes, random)
  return {
    random: drawn.random,
    seen: [...seen.filter((each) => each !== id), id],
    due: [...due, { id, at: begins + drawn.value }],
  }
}

/**
 * What a day brings, given what was drawn for the days before it. If it has something besides
 * that isn't drawn, given the ids of what is, that takes the place of the second event.
 */
export const pickEvents = (
  events: readonly LaterEvent[],
  day: number,
  { random, seen }: Drawn,
  config: Config,
  besides: (ids: readonly string[]) => Drawn["due"][number] | undefined = () =>
    undefined,
): Drawn => {
  const { some, two } = config.troubles
  const chance = randomBelow(random, 100)
  const alsoOn = (drawn: Drawn): Drawn => {
    const other = besides(drawn.due.map(({ id }) => id))
    return other ? { ...drawn, due: [...drawn.due, other] } : drawn
  }
  const quiet = () => alsoOn({ random: chance.random, seen, due: [] })
  if (chance.value >= some) return quiet()

  const known = events.filter((event) => day >= event.fromDay)
  const may = known.filter((event) => suits(event, day, config))
  const isLeft = ({ id }: LaterEvent) => !seen.includes(id)
  const left = may.filter(isLeft)
  // What is left has to wait for a better day, and all the rest for that. Nothing waits
  // for rain, as none may be planned any more.
  const isAwaited = (each: LaterEvent) =>
    isLeft(each) && !("inRain" in each.comes)
  if (left.length === 0 && known.some(isAwaited)) return quiet()

  // Once all were seen they begin anew, but not with the one that came last.
  const last = seen.findLast((id) => known.some((each) => each.id === id))
  const others = may.filter(({ id }) => id !== last)
  const isAnew = left.length === 0 && others.length > 0
  const from = left.length > 0 ? left : isAnew ? others : may
  const first = drawOne(from, chance.random)
  if (!first.event) return quiet()
  const { event } = first
  const one = withEvent(
    { random: first.random, seen: isAnew ? [last!] : seen, due: [] },
    event,
    day,
    config,
  )
  const both = alsoOn(one)
  if (both !== one) return both

  const also = randomBelow(one.random, 100)
  const single = { ...one, random: also.random }
  if (also.value >= two) return single
  const fitting = may.filter(
    (each) => !one.seen.includes(each.id) && canGoTogether(each, event),
  )
  const second = drawOne(fitting, also.random)
  return second.event
    ? withEvent({ ...one, random: second.random }, second.event, day, config)
    : single
}

/**
 * A day with this event and no other. It may be a day before its first one, for whoever wants
 * to see it, but one with rain for what only comes in that: see `needsRainOn`.
 */
export const pickAsked = (
  events: readonly LaterEvent[],
  id: string,
  day: number,
  drawn: Drawn,
  config: Config,
): Drawn => {
  const event = events.find((each) => each.id === id)
  if (!event) {
    const ids = events.map((each) => each.id).join(", ")
    throw new Error(`There is no event ${id}, but there are: ${ids}`)
  }
  return withEvent({ ...drawn, due: [] }, event, day, config)
}
