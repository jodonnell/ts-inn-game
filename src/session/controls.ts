import { DIALOGUE, type ChoiceId } from "@/src/sim/dialogue"
import type { Direction, PlayerInput } from "@/src/sim/input"
import { isPage, type Asked } from "@/src/sim/report"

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

const PICKS: readonly Action[] = ["pick1", "pick2", "pick3", "pick4"]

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
  takeInput: (told: Asked | null) => PlayerInput
  /**
   * Forgets everything, so what was pressed before the game or a menu could
   * take it does nothing. What is still down counts once it goes down anew.
   */
  release: () => void
  /** Whether the game is to go by faster now. If it is missing, it never is. */
  isFastForward?: () => boolean
}>

export type Controls = InputSource &
  Readonly<{
    /**
     * The choice that interact would pick where it does nothing else, or null if there is none to make.
     * Up and down move it. It starts on the first choice of each line, and goes
     * back there if the one it is on is no longer to be had.
     */
    cursor: () => ChoiceId | null
    /**
     * Which page of the shop's shelves is open in this window, counted from 0. Up and
     * down go to nothing on the others. It starts on the first each time.
     */
    leaf: () => number
    /** Opens another, as left and right do. */
    turnTo: (leaf: number) => void
    /** Calls back when the cursor moves or a page is turned. Returns a function that stops it. */
    watchCursor: (listener: () => void) => () => void
    /**
     * Calls back with each press as it is taken, for what is no part of the
     * game. Returns a function that stops it.
     */
    watchPresses: (listener: (action: Action) => void) => () => void
    /** Moves the cursor, as a mouse over a choice does. */
    pointAt: (choice: ChoiceId) => void
    /** Picks the choice at the cursor, as interact does. */
    confirm: () => void
    /** Moves the cursor to a choice and picks it, as a click does. */
    choose: (choice: ChoiceId) => void
    /** Asks to skip the opening scene or the reveal of the report, as interact does. */
    skip: () => void
    /** Stops listening. */
    dispose: () => void
  }>

/** What of it can be picked on one page of the shop, or anywhere else. */
const choicesOn = (told: Asked | null, leaf: number): readonly ChoiceId[] => {
  const hidden = (told?.leaves ?? []).filter((_, i) => i !== leaf).flat()
  return (told?.choices ?? []).filter((id) => !hidden.includes(id))
}

const directionOf = (value: number) => Math.sign(value) as Direction

/** One player's controls, from every device they can use. */
export const createControls = (devices: readonly InputDevice[]): Controls => {
  /** What the player was being told in the last step. */
  let told: Asked | null = null
  let cursor: ChoiceId | null = null
  let leaf = 0
  /** A page was turned in this step, which nobody can have seen yet: nothing on it is picked. */
  let hasTurned = false
  let chosen: ChoiceId | null = null
  let skips = false
  /** Interact went down for something other than the question. */
  let acts = false
  /** How many presses of it have yet to go into a step, which each has one of. */
  let cheats = 0
  const watchers = new Set<() => void>()
  const pressWatchers = new Set<(action: Action) => void>()

  const moveCursor = (choice: ChoiceId | null, to = leaf) => {
    if (choice === cursor && to === leaf) return
    cursor = choice
    leaf = to
    watchers.forEach((watcher) => watcher())
  }

  /** What closes the shop stays marked, and otherwise the first thing on the page is. */
  const turn = (to: number) => {
    const [close = null, first = close] = choicesOn(told, to)
    hasTurned = true
    moveCursor(cursor === told?.choices[0] ? cursor : first, to)
  }

  const takePresses = () => {
    const presses = devices.flatMap((device) => device.takePressed())
    for (const action of presses) {
      if (action === "cheat") cheats += 1
      pressWatchers.forEach((watcher) => watcher(action))
    }
    return presses
  }

  /**
   * Uses up the presses so far on the question, in the order they happened.
   * Whatever comes after a pick does nothing, as the question is answered, but
   * for interact where that is for something else.
   */
  const answerWith = (presses: readonly Action[]) => {
    const pages = told?.leaves?.length ?? 0
    for (const action of presses) {
      const over = Number(action === "right") - Number(action === "left")
      if (pages > 0 && over !== 0) turn((leaf + over + pages) % pages)
      if (action === "interact" && told?.interactActs) {
        acts = true
        continue
      }
      if (!cursor || chosen) continue
      if (action === "interact" && !hasTurned) chosen = cursor
      // Numbers and Q are for a guest's answers, not a page.
      const isTalk = told !== null && !isPage(told.line)
      if (isTalk && action === "rightWithYou") chosen = action
      const choices = choicesOn(told, leaf)
      const picked = isTalk ? choices[PICKS.indexOf(action)] : undefined
      if (picked) {
        chosen = picked
        moveCursor(picked)
      }
      // Nobody walks with a page open, so what does elsewhere moves the mark there too.
      const isOnPage = told !== null && isPage(told.line)
      const isDown = action === "answerDown" || (isOnPage && action === "down")
      const isUp = action === "answerUp" || (isOnPage && action === "up")
      const by = Number(isDown) - Number(isUp)
      const at = choices.indexOf(cursor) + by + choices.length
      moveCursor(choices[at % choices.length])
    }
  }
  /** Catches up with the devices before something is done on the screen. */
  const catchUp = () => {
    if (cursor || told?.leaves) answerWith(takePresses())
  }

  return {
    update: () => devices.forEach((device) => device.update?.()),
    takeInput(next) {
      const held = new Set(devices.flatMap((device) => [...device.held()]))
      const isSameLine = next?.line === told?.line
      const last = Math.max(0, (next?.leaves?.length ?? 0) - 1)
      const open = isSameLine ? Math.min(leaf, last) : 0
      const choices = choicesOn(next, open)
      // On a new line it can have been clicked since the screen showed that.
      const kept = isSameLine ? cursor : chosen
      moveCursor(choices.find((id) => id === kept) ?? choices[0] ?? null, open)
      told = next
      const isAsked = cursor !== null
      catchUp()
      hasTurned = false
      const pressed = new Set(takePresses())
      // Q works while a guest still asks, before their answers show.
      const hasAnswers =
        next !== null &&
        !isPage(next.line) &&
        DIALOGUE[next.line].choices.length > 0
      if (!isAsked && hasAnswers && pressed.has("rightWithYou")) {
        chosen ??= "rightWithYou"
      }
      // A direction that went down and up since the last step still counts.
      const down = held.union(pressed)
      const has = (action: Action) => down.has(action)
      const along = (forward: boolean, back: boolean) =>
        Number(forward) - Number(back)
      const right = along(has("right"), has("left"))
      // While there are answers, the arrows' up and down are for them.
      const isWalkedBy = (action: Action) => !isAsked && has(action)
      const below = along(
        has("down") || isWalkedBy("answerDown"),
        has("up") || isWalkedBy("answerUp"),
      )
      const [moveX, moveY] = [right + below, below - right].map(directionOf)
      const runs = held.has("run") && (moveX !== 0 || moveY !== 0)
      const choice = chosen
      const presses = pressed.has("interact") || skips
      const interactPressed = acts || (!isAsked && presses)
      chosen = null
      skips = false
      acts = false
      const cheatsNow = cheats > 0
      if (cheatsNow) cheats -= 1
      return {
        // The camera looks from the south-east: up the screen is north-west on
        // the map, and right is north-east.
        ...{ moveX, moveY },
        ...(runs && { runs: true }),
        ...(cheatsNow && { cheats: true }),
        interactPressed,
        interactHeld: held.has("interact"),
        choice,
      }
    },
    release() {
      devices.forEach((device) => device.release())
      chosen = null
      skips = false
      acts = false
      cheats = 0
    },
    isFastForward: () =>
      devices.some((device) => device.held().has("fastForward")),
    cursor: () => cursor,
    leaf: () => leaf,
    turnTo(to) {
      catchUp()
      turn(to)
    },
    watchCursor(listener) {
      watchers.add(listener)
      return () => watchers.delete(listener)
    },
    watchPresses(listener) {
      pressWatchers.add(listener)
      return () => pressWatchers.delete(listener)
    },
    pointAt(choice) {
      catchUp()
      if (!chosen && told?.choices.includes(choice)) moveCursor(choice)
    },
    confirm() {
      catchUp()
      if (!hasTurned) chosen ??= cursor
    },
    choose(choice) {
      catchUp()
      if (chosen) return
      chosen = choice
      if (told?.choices.includes(choice)) moveCursor(choice)
    },
    skip() {
      skips = true
    },
    dispose: () => devices.forEach((device) => device.dispose()),
  }
}
