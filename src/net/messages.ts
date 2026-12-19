import { stateOf } from "@/src/sim/check"
import { DIALOGUE } from "@/src/sim/dialogue"
import { readInput, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"

/*
 * What players' windows send each other once they have said hello: see hello.ts.
 * Whatever comes is checked here. What isn't as it should be is no message.
 */

/** What the window that runs the rules sends: the first state, and each new one. */
export type StateMessage = Readonly<{ kind: "state"; state: GameState }>

/** What the other one sends, for each of its steps. */
export type InputMessage = Readonly<{
  kind: "input"
  /** Each has a higher number than the one before, from 1. */
  number: number
  input: PlayerInput
}>

const fieldsOf = (message: unknown, kind: string) => {
  const fields = (message ?? {}) as Readonly<Record<string, unknown>>
  return fields.kind === kind ? fields : null
}

/** The state in a message, or null if it holds none that the inn could have. */
export const stateIn = (message: unknown): GameState | null =>
  stateOf(fieldsOf(message, "state")?.state, innWorld)

const isChoice = (choice: string) =>
  Object.values(DIALOGUE).some(({ choices }) =>
    choices.some(({ id }) => id === choice),
  )

/** The input in a message and its number, or null if it holds none. */
export const inputIn = (
  message: unknown,
): Pick<InputMessage, "number" | "input"> | null => {
  const { number, input: sent } = fieldsOf(message, "input") ?? {}
  const read = readInput(sent)
  if (!read || !Number.isSafeInteger(number) || Number(number) < 1) return null
  // Only the window that runs the rules fills in for what is late.
  const { isLate: _, ...input } = read
  void _
  if (input.choice !== null && !isChoice(input.choice)) return null
  return { number: Number(number), input }
}
