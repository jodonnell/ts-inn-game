import { MINUTES_PER_DAY } from "./clock"
import type { Config } from "./config"
import type { TimeRange } from "./config/ranges"
import { numberIn, randomBelow } from "./random"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * How a later day picks what it brings, out of a list of any length: laterEvents.ts has
 * that of the game. Nothing comes again before the rest was seen, more comes as days go
 * on, and at times two come on one day.
 */

/** Something that a later day may bring: all that there is to say of when it does. */
export type LaterEvent = Readonly<{
  /** What it is called in the state, in saves and when it is asked for. */
  id: string
  /** How likely it is, next to the others that could come. Most are 1. */
  weight: number
  /** The first day on which it may come, counted from the first of the game, which is 0. */
  fromDay: number
  /**
   * From when until when it may begin, in minutes after midnight. What comes at night goes
   * on past 24 * 60, up to the `newDay` after. Or it comes only in the course of another
   * event, so many minutes after that has begun, and never by itself.
   */
  comes: TimeRange | Readonly<{ in: string; after: TimeRange }>
  /** Those that are never on the same day. Either of two may say so. */
  notWith?: readonly string[]
  /** The state as it begins, at the end of a step. It sees to its own end. */
  start: (world: World, state: GameState, config: Config) => GameState
}>

/** What is drawn for a day, and what the next one goes by. */
export type Drawn = Pick<Troubles, "random" | "seen" | "due">

/** So many of a hundred: `first` on the first later day, and more with each after it. */
type Rising = Readonly<{ first: number; rises: number; most: number }>

const percentOn = (day: number, { first, rises, most }: Rising): number =>
  Math.min(most, first + day * rises)

const canGoTogether = (one: LaterEvent, other: LaterEvent): boolean =>
  one.id !== other.id &&
  !one.notWith?.includes(other.id) &&
  !other.notWith?.includes(one.id)

/** Draws one of these, each as likely as it weighs. */
const drawOne = (
  events: readonly LaterEvent[],
  drawnBefore: number,
): Readonly<{ event: LaterEvent | undefined; random: number }> => {
  const all = events.reduce((sum, { weight }) => sum + weight, 0)
  if (all === 0) return { event: undefined, random: drawnBefore }
  const { value, random } = randomBelow(drawnBefore, all)
  let left = value
  const event = events.find(({ weight }) => (left -= weight) < 0)
  return { event, random }
}

/** With one more event on a day, at a time that is drawn. */
const withEvent = (
  { random, seen, due }: Drawn,
  { id, comes }: LaterEvent,
  day: number,
): Drawn => {
  const begins =
    "in" in comes
      ? due.find((each) => each.id === comes.in)!.at
      : day * MINUTES_PER_DAY
  const drawn = numberIn("in" in comes ? comes.after : comes, random)
  return {
    random: drawn.random,
    seen: [...seen.filter((each) => each !== id), id],
    due: [...due, { id, at: begins + drawn.value }],
  }
}

/** What a day brings, given what was drawn for the days before it. */
export const pickEvents = (
  events: readonly LaterEvent[],
  day: number,
  { random, seen }: Drawn,
  { troubles: { fromDay, some, two } }: Config,
): Drawn => {
  const chance = randomBelow(random, 100)
  const quiet: Drawn = { random: chance.random, seen, due: [] }
  if (chance.value >= percentOn(day - fromDay, some)) return quiet

  const may = events.filter((event) => day >= event.fromDay)
  const alone = may.filter(({ comes }) => !("in" in comes))
  const isLeft = ({ id }: LaterEvent) => !seen.includes(id)
  const left = alone.filter(isLeft)
  // Once all were seen they begin anew, but not with the one that came last.
  const last = seen.findLast((id) => alone.some((each) => each.id === id))
  const others = alone.filter(({ id }) => id !== last)
  const isAnew = left.length === 0 && others.length > 0
  const from = left.length > 0 ? left : isAnew ? others : alone
  const first = drawOne(from, chance.random)
  if (!first.event) return quiet
  const { event } = first
  const one = withEvent(
    { random: first.random, seen: isAnew ? [last!] : seen, due: [] },
    event,
    day,
  )

  const also = randomBelow(one.random, 100)
  const single = { ...one, random: also.random }
  if (also.value >= percentOn(day - fromDay, two)) return single
  const fitting = may.filter(
    (each) =>
      !one.seen.includes(each.id) &&
      canGoTogether(each, event) &&
      (!("in" in each.comes) || each.comes.in === event.id),
  )
  const second = drawOne(fitting, also.random)
  return second.event
    ? withEvent({ ...one, random: second.random }, second.event, day)
    : single
}

/**
 * A day with this event and no other, but for one that it comes in the course of. It may
 * be a day before its first one, for whoever wants to see it.
 */
export const pickAsked = (
  events: readonly LaterEvent[],
  id: string,
  day: number,
  drawn: Drawn,
): Drawn => {
  const event = events.find((each) => each.id === id)
  if (!event) {
    const ids = events.map((each) => each.id).join(", ")
    throw new Error(`There is no event ${id}, but there are: ${ids}`)
  }
  const { comes } = event
  const before =
    "in" in comes
      ? pickAsked(events, comes.in, day, drawn)
      : { ...drawn, due: [] }
  return withEvent(before, event, day)
}
