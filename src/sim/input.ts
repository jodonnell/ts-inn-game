/** A step back, none, or a step forward, along one axis. */
export type Direction = -1 | 0 | 1

/** What one player does in one step. */
export type PlayerInput = Readonly<{
  moveX: Direction
  moveY: Direction
  /** Interact went down since the last step. */
  interactPressed: boolean
  interactHeld: boolean
}>

/** Each player's input for one step, by player id. */
export type Inputs = Readonly<Record<string, PlayerInput>>

export const NO_INPUT: PlayerInput = {
  moveX: 0,
  moveY: 0,
  interactPressed: false,
  interactHeld: false,
}

/** A field of untrusted data, if it is a record with that field of its own. */
const ownField = (data: unknown, key: string): unknown =>
  typeof data === "object" &&
  data !== null &&
  !Array.isArray(data) &&
  Object.hasOwn(data, key)
    ? (data as Record<string, unknown>)[key]
    : undefined

const DIRECTIONS: readonly Direction[] = [-1, 0, 1]

/**
 * One player's input, from inputs that may have come over the network. If any
 * part of it is missing or malformed, all of it counts as no input.
 */
export const inputOf = (inputs: unknown, playerId: string): PlayerInput => {
  const sent = ownField(inputs, playerId)
  const directionOf = (key: keyof PlayerInput) =>
    DIRECTIONS.find((direction) => direction === ownField(sent, key))
  const moveX = directionOf("moveX")
  const moveY = directionOf("moveY")
  const interactPressed = ownField(sent, "interactPressed")
  const interactHeld = ownField(sent, "interactHeld")
  return moveX !== undefined &&
    moveY !== undefined &&
    typeof interactPressed === "boolean" &&
    typeof interactHeld === "boolean"
    ? { moveX, moveY, interactPressed, interactHeld }
    : NO_INPUT
}
