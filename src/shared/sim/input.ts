/** A step back, none, or a step forward, along one axis. */
export type Direction = -1 | 0 | 1

/**
 * How a player is away whose window is gone: they may come back any moment, or
 * they have left or been waited for long enough. See away.ts.
 */
export type Away = "briefly" | "forGood"

/** What one player does in one step. */
export type PlayerInput = Readonly<{
  moveX: Direction
  moveY: Direction
  /** They run instead of walking, as long as they have the breath. */
  runs?: true
  /** They give the inn money from nowhere, to try things out: see `withCheats` in money.ts. */
  cheats?: true
  /** Interact went down since the last step. */
  interactPressed: boolean
  interactHeld: boolean
  /**
   * The id of the choice just picked in a conversation, if any. It can be any
   * text: one that isn't on the player's current line does nothing.
   */
  choice: string | null
  /**
   * The player's own input for this step hasn't come yet, so this stands in for
   * it. They go on as they were, but how long interact is held doesn't count.
   */
  isLate?: true
  /** Nobody plays this player now, so the rest of the input says nothing. */
  away?: Away
}>

/** Each player's input for one step, by player id. */
export type Inputs = Readonly<Record<string, PlayerInput>>

export const NO_INPUT: PlayerInput = {
  moveX: 0,
  moveY: 0,
  interactPressed: false,
  interactHeld: false,
  choice: null,
}

/** A field of untrusted data, if it is a record with that field of its own. */
export const ownField = (data: unknown, key: string): unknown =>
  typeof data === "object" &&
  data !== null &&
  !Array.isArray(data) &&
  Object.hasOwn(data, key)
    ? (data as Record<string, unknown>)[key]
    : undefined

const DIRECTIONS: readonly Direction[] = [-1, 0, 1]
const AWAY: readonly Away[] = ["briefly", "forGood"]

/**
 * An input in data that may have come over the network, or null if any part of
 * it is missing or malformed.
 */
export const readInput = (sent: unknown): PlayerInput | null => {
  const directionOf = (key: keyof PlayerInput) =>
    DIRECTIONS.find((direction) => direction === ownField(sent, key))
  const moveX = directionOf("moveX")
  const moveY = directionOf("moveY")
  const interactPressed = ownField(sent, "interactPressed")
  const interactHeld = ownField(sent, "interactHeld")
  const choice = ownField(sent, "choice")
  const runs = ownField(sent, "runs") === true && { runs: true as const }
  const cheats = ownField(sent, "cheats") === true && { cheats: true as const }
  const late = ownField(sent, "isLate") === true && { isLate: true as const }
  const how = AWAY.find((each) => each === ownField(sent, "away"))
  const away = how && { away: how }
  return moveX !== undefined &&
    moveY !== undefined &&
    typeof interactPressed === "boolean" &&
    typeof interactHeld === "boolean" &&
    (choice === null || typeof choice === "string")
    ? {
        ...{ moveX, moveY, interactPressed, interactHeld, choice },
        ...{ ...runs, ...cheats, ...late, ...away },
      }
    : null
}

/**
 * Where interact could both tap and work, holding it for this many steps works, and letting
 * go sooner taps.
 */
// A quarter of a second
export const TAP_STEPS = 5

/** One player's input. If it is missing or malformed, it counts as none. */
export const inputOf = (inputs: unknown, playerId: string): PlayerInput =>
  readInput(ownField(inputs, playerId)) ?? NO_INPUT

/**
 * What the input of a game is, for those who pass it on. A mode may have more in it than is
 * said here, and then says how it is read, and what of it goes on.
 */
export type InputKind = Readonly<{
  /** What `readInput` does. */
  read: (sent: unknown) => PlayerInput | null
  /** Whether a player only goes on in a step as in the one before. */
  goesOn: (before: PlayerInput, next: PlayerInput) => boolean
  isWalking: (input: PlayerInput) => boolean
  /** Without what is done but once, by a press. */
  heldOn: (input: PlayerInput) => PlayerInput
}>

/** An input with nothing more in it. */
export const PLAIN_INPUT: InputKind = {
  read: readInput,
  goesOn: (before, next) =>
    !next.interactPressed &&
    !next.cheats &&
    next.interactHeld === before.interactHeld &&
    next.choice === null &&
    next.moveX === before.moveX &&
    next.moveY === before.moveY &&
    next.runs === before.runs,
  isWalking: ({ moveX, moveY }) => moveX !== 0 || moveY !== 0,
  heldOn: ({ cheats: _, ...input }) => {
    void _
    return { ...input, interactPressed: false, choice: null }
  },
}
