import { dayOf, timeOf } from "./clock"
import type { Config } from "./config"
import type { GameState, Troubles } from "./state"

/*
 * What goes wrong on later days, by name, for a development build to have it at once: see
 * `?event=` in newGame.ts. It is in place of whatever was drawn for that day.
 */

/** In minutes, for whoever tries it to look around first. */
const SOON = 3

/** What has each of them begin at a time. */
const EVENTS = {
  "room-numbers": (at: number) => ({ numbersAt: at }),
} as const satisfies Record<string, (at: number) => Partial<Troubles>>
export type EventId = keyof typeof EVENTS

export const isEventId = (id: string | null): id is EventId =>
  id !== null && Object.hasOwn(EVENTS, id)

/** The state with this to come in a few minutes, on whichever day it is. */
export const withEventSoon = (
  state: GameState,
  id: EventId,
  config: Config,
): GameState => {
  const now = Math.floor(timeOf(state, config))
  const { random } = state.troubles
  const day = dayOf(now + SOON, config)
  return {
    ...state,
    troubles: { random, day, ...EVENTS[id](now + SOON) },
  }
}
