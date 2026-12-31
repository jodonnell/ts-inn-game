import type { PlayerInput } from "@/src/shared/sim/input"

/* What players have in their hands, and what comes of it, whatever is played. */

/**
 * What a key or button does. Directions go by the screen. `answerUp` and
 * `answerDown` move the marked answer while there are answers, and walk
 * otherwise. `pick1` to `pick4` pick the answer of that number. `menu` opens and
 * closes the menu over the game, and `back` leaves it as Escape does: see
 * `watchPresses`. `zoomIn` and `zoomOut` have the drone go down and up.
 */
export type Action =
  | "up"
  | "down"
  | "left"
  | "right"
  | "run"
  | "interact"
  | "answerUp"
  | "answerDown"
  | "pick1"
  | "pick2"
  | "pick3"
  | "pick4"
  | "menu"
  | "back"
  | "zoomIn"
  | "zoomOut"

/** Something a player holds in their hands: a keyboard, a mouse or a gamepad. */
export type InputDevice = Readonly<{
  /** Looks at it again, for a device that doesn't tell of changes by itself. */
  update?: () => void
  held: () => ReadonlySet<Action>
  /**
   * What went down since this was last asked, even if it is up again: every
   * press, in the order they happened.
   */
  takePressed: () => readonly Action[]
  /** Forgets everything. What is still down counts once it goes down anew. */
  release: () => void
  /** Stops listening. */
  dispose: () => void
}>

/** Where a player's input comes from. */
export type InputSource = Readonly<{
  /** Looks at the devices again. Call it often, so no quick press is missed. */
  update: () => void
  /** What the player does in the next step. Each press is given only once. */
  takeInput: () => PlayerInput
  /**
   * Forgets everything, so what was pressed before the game or a menu could
   * take it does nothing. What is still down counts once it goes down anew.
   */
  release: () => void
}>

/** Every press, for what is no part of the game, such as a menu over it. */
export type Presses = Readonly<{
  /**
   * Calls back with each press as it is taken. Returns a function that stops it.
   */
  watchPresses: (listener: (action: Action) => void) => () => void
}>

/** What a menu over a game is worked with. */
export type MenuControls = InputSource & Presses
