import { dayOf, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { LATER_EVENTS } from "./laterEvents"
import { pickAsked, pickEvents } from "./pickEvents"
import type { GameState, Troubles } from "./state"
import type { World } from "./world"

/*
 * What goes wrong on later days. The first day has a story of its own, see firstDay.ts, and
 * so has the morning after it. From then on it is drawn as each day begins what it brings,
 * out of the list in laterEvents.ts and as pickEvents.ts has it, by random numbers of its
 * own, so that nothing else that is drawn changes with it. Each event begins here at its
 * time, and what it does from then on is up to its own rules. The garbage truck isn't
 * drawn: it comes on set days, whatever else does, see garbage.ts.
 */

/** What a day brings, given what those before it did. */
const drawFor = (
  { troubles, weather }: GameState,
  day: number,
  config: Config,
): Troubles => {
  if (day < config.troubles.fromDay) return troubles
  return { ...pickEvents(LATER_EVENTS, day, troubles, config, weather), day }
}

/** What goes wrong by the end of a step, which is drawn anew as a day begins. */
export const stepTroubles = (
  _: World,
  state: GameState,
  config: Config,
): Pick<GameState, "troubles"> => {
  const { step, playFrom, troubles } = state
  const today = dayOf(timeAfter({ step, playFrom }, config), config)
  return {
    troubles: today <= troubles.day ? troubles : drawFor(state, today, config),
  }
}

/**
 * The state with this event on a day, and nothing else: for tests, and to try an event
 * out. It is as if that day had been drawn, so nothing is for any day before it.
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
  const { troubles, weather } = state
  const drawn = pickAsked(LATER_EVENTS, id, day, troubles, config, weather)
  return { ...state, troubles: { ...drawn, day } }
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
            world,
            each,
            config,
          ) ?? each)
        : each,
    state,
  )
}
