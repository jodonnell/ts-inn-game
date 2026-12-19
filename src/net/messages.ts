import { stateOf } from "@/src/sim/check"
import { DIALOGUE } from "@/src/sim/dialogue"
import { readInput, type PlayerInput } from "@/src/sim/input"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"

/*
 * What players' windows send each other once they have said hello: see hello.ts.
 * Whatever comes is checked here. What isn't as it should be is no message.
 */

/** Which of the other window's inputs have had their effect on a state. */
export type Used = Readonly<{
  /** The number of the last one, or 0 before the first. */
  input: number
  /**
   * For how many steps its player has walked on as in that one, before the
   * inputs for them came: see `goesOn` in src/session/inputQueue.ts.
   */
  ahead: number
}>

/** A state of the game, as the window that runs the rules says it. */
export type Answer = Readonly<{ state: GameState; used: Used }>

/** What the window that runs the rules sends: the first state, and each new one. */
export type StateMessage = Answer & Readonly<{ kind: "state" }>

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

const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && Number(value) >= 0

/**
 * The state in a message and the inputs it has used, or null if it holds none
 * that the inn could have.
 */
export const stateIn = (message: unknown): Answer | null => {
  const fields = fieldsOf(message, "state")
  const state = stateOf(fields?.state, innWorld)
  const { input, ahead } = (fields?.used ?? {}) as Partial<Used>
  return state && isCount(input) && isCount(ahead)
    ? { state, used: { input, ahead } }
    : null
}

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
