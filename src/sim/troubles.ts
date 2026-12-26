import { dayOf, timeAfter, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { LATER_EVENTS } from "./laterEvents"
import { beatDue, beginBeat, dueOf, notOnDayOf } from "./stories/today"
import { STORY_BEATS } from "./stories/list"
import { pickAsked, pickEvents, possibleOn } from "./pickEvents"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins what it brings,
 * out of the list in laterEvents.ts and as pickEvents.ts has it, by random numbers of its
 * own, so that nothing else that is drawn changes with it. Each event begins here at its
 * time, and what it does from then on is up to its own rules. The garbage truck isn't
 * drawn: it comes on set days, whatever else does, see garbage.ts. Nor are the beats of
 * stories, one of which may take the place of the second event: see stories/today.ts.
 */

/** What of an earlier day goes on into this one: what a plumber has done, see plumber.ts. */
const lastingOn = (
  day: number,
  { soundUntil, clogged }: Troubles,
): Partial<Troubles> => ({
  ...(soundUntil !== undefined && soundUntil > day && { soundUntil }),
  ...(clogged && { clogged }),
})

/** What a day brings, given what those before it did. */
const drawFor = (
  world: World,
  state: GameState,
  day: number,
  config: Config,
): Troubles => {
  const { troubles } = state
  if (day < config.troubles.fromDay) return troubles
  const inn = { world, state, day, config }
  const without = notOnDayOf(inn)
  const events = possibleOn(LATER_EVENTS, state.kitchen, day).filter(
    ({ id }) => !without.includes(id),
  )
  return {
    ...pickEvents(events, day, troubles, config, (ids) => beatDue(inn, ids)),
    ...{ ...lastingOn(day, troubles), day },
  }
}

/** What goes wrong by the end of a step, which is drawn anew as a day begins. */
export const stepTroubles = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "troubles"> => {
  const { step, playFrom, troubles } = state
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  return {
    troubles:
      today <= troubles.day ? troubles : drawFor(world, state, today, config),
  }
}

/** What the next day will bring, for whoever tells of it the evening before. */
export const comingTomorrow = (
  world: World,
  state: GameState,
  config: Config,
): Troubles["due"] => {
  const { troubles } = state
  const tomorrow = todayOf(state, config) + 1
  // It is only known by now if it was asked for: see `withAsked`.
  if (troubles.day === tomorrow) return troubles.due
  return tomorrow < config.troubles.fromDay
    ? []
    : drawFor(world, state, tomorrow, config).due
}

/**
 * The state with this event, or this beat of a story, on a day, and nothing else but what it comes in the course of:
 * for tests, and to try an event out. It is as if that day had been drawn, so nothing is
 * for any day before it.
 */
export const withAsked = (
  state: GameState,
  id: string,
  day: number,
  config: Config,
): GameState => {
  const { fromDay } = config.troubles
  if (day < fromDay)
    throw new RangeError(`No event comes on day ${day}, before ${fromDay}`)
  const { troubles } = state
  const beat = STORY_BEATS.find((each) => each.id === id)
  const drawn = beat
    ? { ...troubles, due: [dueOf(beat.id, day)] }
    : pickAsked(LATER_EVENTS, id, day, troubles, config)
  return { ...state, troubles: { ...drawn, ...lastingOn(day, troubles), day } }
}

/** The state at the end of a step, in which what is drawn for the day may begin. */
export const stepTrouble = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, troubles } = state
  const now = timeOf(state, config)
  const before = timeOf({ step: step - 1, playFrom }, config)
  return troubles.due.reduce(
    (each, { id, at }) =>
      now >= at && before < at
        ? (LATER_EVENTS.find((event) => event.id === id)?.start(
            ...([world, each, config] as const),
          ) ?? beginBeat(world, each, id, config))
        : each,
    state,
  )
}
