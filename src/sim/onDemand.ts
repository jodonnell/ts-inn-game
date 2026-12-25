import { sendInspector } from "./inspector"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * What otherwise comes by chance on some later day, at once and on any day: for who works
 * on the game, and for tests. Nothing in the game itself asks for it.
 */

const EVENTS = {
  inspector: sendInspector,
} as const satisfies Record<
  string,
  (world: World, state: GameState) => GameState
>

export type EventId = keyof typeof EVENTS

export const isEvent = (id: string | null): id is EventId =>
  id !== null && Object.hasOwn(EVENTS, id)

/** The state with this just begun, once play has. */
export const withEvent = (
  world: World,
  state: GameState,
  event: EventId,
): GameState => (state.playFrom === null ? state : EVENTS[event](world, state))
