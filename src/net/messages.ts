import { inputOf, type PlayerInput } from "@/src/sim/input"
import type { GameState } from "@/src/sim/state"

/** What the window that runs the rules sends, for the first state and each new one. */
export type StateMessage = Readonly<{ kind: "state"; state: GameState }>

/** What the other one sends, for each of its steps. */
export type InputMessage = Readonly<{ kind: "input"; input: PlayerInput }>

const isOfKind = (message: unknown, kind: string) =>
  (message as { kind?: unknown } | null)?.kind === kind

/** The state in a message, or null if it holds none. The state isn't checked. */
export const stateIn = (message: unknown): GameState | null =>
  isOfKind(message, "state") ? (message as StateMessage).state : null

/** The input in a message, or null if it holds none. */
export const inputIn = (message: unknown): PlayerInput | null =>
  isOfKind(message, "input") ? inputOf(message, "input") : null
