import { dayOf, timeAfter, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import { LATER_EVENTS } from "./laterEvents"
import { goesOn } from "./laundry"
import { pickAsked, pickEvents } from "./pickEvents"
import { isPowerOut } from "./power"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins what it brings,
 * out of the list in laterEvents.ts and as pickEvents.ts has it, by random numbers of its
 * own, so that nothing else that is drawn changes with it. Each event begins here at its
 * time, and what it does from then on is up to its own rules.
 */

type Around = Pick<GameState, "step" | "playFrom" | "troubles">

/** What a day brings, given what those before it did. */
const drawFor = (day: number, troubles: Troubles, config: Config): Troubles =>
  day < config.troubles.fromDay
    ? troubles
    : { ...pickEvents(LATER_EVENTS, day, troubles, config), day }

/** What goes wrong by the end of a step, which is drawn anew as a day begins. */
export const stepTroubles = (
  _: World,
  { step, playFrom, troubles }: Around,
  config: Config,
): Pick<GameState, "troubles"> => {
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  return {
    troubles:
      today <= troubles.day ? troubles : drawFor(today, troubles, config),
  }
}

/** What the next day will bring, for whoever tells of it the evening before. */
export const comingTomorrow = (
  { step, playFrom, troubles }: Around,
  config: Config,
): Troubles["due"] => {
  const tomorrow = todayOf({ step, playFrom }, config) + 1
  return tomorrow < config.troubles.fromDay
    ? []
    : drawFor(tomorrow, troubles, config).due
}

/**
 * The state with this event on a day, and nothing else but what it comes in the course of:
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
  const drawn = pickAsked(LATER_EVENTS, id, day, state.troubles)
  return { ...state, troubles: { ...drawn, day } }
}

/**
 * The state at the end of a step, in which what is drawn for the day may begin. If nobody
 * has seen to the power, it is back as the rain is over.
 */
export const stepTrouble = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom, troubles } = state
  const now = timeOf(state, config)
  const before = timeOf({ step: step - 1, playFrom }, config)
  const isNow = (at: number) => now >= at && before < at
  const begun = troubles.due.reduce(
    (each, { id, at }) =>
      isNow(at)
        ? LATER_EVENTS.find((event) => event.id === id)!.start(
            ...([world, each, config] as const),
          )
        : each,
    state,
  )
  const { rain } = troubles
  if (!rain || !isNow(rain.until) || !isPowerOut(begun)) return begun
  return { ...begun, power: { back: step }, laundry: goesOn(begun, config) }
}
