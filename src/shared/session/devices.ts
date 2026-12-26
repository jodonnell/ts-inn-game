import type { PlayerInput } from "@/src/shared/sim/input"

/* What players have in their hands, and what comes of it, whatever is played. */

/**
 * What a key or button does. Directions go by the screen. `answerUp` and
 * `answerDown` move the marked answer while there are answers, and walk
 * otherwise. In the shop `up` and `down` do too, and `left` and `right` turn the
 * pages of its shelves. `pick1` to `pick4` pick the answer of that number, and
 * `rightWithYou` says "I'll be right with you" instead. `menu` opens and closes
 * the menu over the game, `back` leaves a menu or a page as Escape does, and
 * `zoomIn`, `zoomOut` and `zoomUsual` are for `zoom.ts`: see `watchPresses`. `fastForward` is for trying things out, and nothing that the
 * player does in the game. So is `cheat`, which gives the inn money, but that goes the way of all input.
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
  | "rightWithYou"
  | "menu"
  | "back"
  | "zoomIn"
  | "zoomOut"
  | "zoomUsual"
  | "fastForward"
  | "cheat"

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
  /**
   * What the player does in the next step, given what they are being told, if
   * they are talking, or that they have a page open. Each press is given only
   * once.
   */
  takeInput(told: Asked | null): PlayerInput
  /**
   * Forgets everything, so what was pressed before the game or a menu could
   * take it does nothing. What is still down counts once it goes down anew.
   */
  release: () => void
  /** Whether the game is to go by faster now. If it is missing, it never is. */
  isFastForward?: () => boolean
}>

/** What a player can answer now, for whoever has input from them. */
export type Asked = Readonly<{
  line: string
  choices: readonly string[]
  /** All that is on each page of what is asked, of which one is seen at a time. */
  leaves?: readonly (readonly string[])[]
  /** Interact does something else where they are, and doesn't pick an answer. */
  interactActs?: boolean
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
