import { SKIP_OPENING } from "@/src/game/sim/opening"
import type { InputSource } from "@/src/shared/session/devices"

/*
 * A key that is held to skip the opening, with a gamepad too, at the inn as out in the
 * street. It is by itself, as both of those have controls of their own.
 */

/** No other key of the game, by where it is. */
const KEY = "KeyX"
/** Y, which fast-forwards at the inn otherwise, and has nothing to go on to on the first trip. */
const BUTTON = 3

/** For how many steps it is held, a bit more than a second: nobody does so by accident. */
export const HOLDS = 24

type Pad = Readonly<{ buttons: readonly Readonly<{ pressed: boolean }>[] }>
type Options = Readonly<{ gamepads?: () => readonly (Pad | null)[] }>

export type Skipping = InputSource &
  Readonly<{
    /** From now on it can be skipped whenever this says so. Returns what ends that. */
    offer: (isThere: () => boolean) => () => void
    /** How much of the time it has been held for by now, from 0 to 1. */
    share: () => number
    dispose: () => void
  }>

export const createSkipping = (
  base: InputSource,
  { gamepads = () => navigator.getGamepads?.() ?? [] }: Options = {},
): Skipping => {
  let isThere = () => false
  let isKeyDown = false
  /** For how many steps it has been held. */
  let held = 0
  /** What skips went down for that, and hasn't been let go of since. */
  let isForSkipping = false
  /** It was down in the last step, so that it is known what it is for. */
  let wasDown = false

  const isPressed = () =>
    isKeyDown ||
    (document.hasFocus() &&
      gamepads().some((pad) => pad?.buttons[BUTTON]?.pressed))

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.code === KEY) isKeyDown = true
  }
  const onKeyUp = ({ code }: KeyboardEvent) => {
    if (code === KEY) isKeyDown = false
  }
  const letGo = () => {
    isKeyDown = false
    held = 0
  }
  window.addEventListener("keydown", onKeyDown)
  window.addEventListener("keyup", onKeyUp)
  window.addEventListener("blur", letGo)

  return {
    update: base.update,
    takeInput(told) {
      const input = base.takeInput(told)
      const skips = isThere() && isPressed()
      wasDown = isPressed()
      isForSkipping = wasDown && (isForSkipping || skips)
      held = skips ? held + 1 : 0
      return held === HOLDS ? { ...input, choice: SKIP_OPENING } : input
    },
    release() {
      letGo()
      base.release()
    },
    // Or a tap would skip it, and the inn would rush by right after. `isThere` can't be asked
    // here: it may look at the game, which asks for this.
    isFastForward: () =>
      (!isPressed() || (wasDown && !isForSkipping)) &&
      (base.isFastForward?.() ?? false),
    offer(next) {
      isThere = next
      return () => {
        if (isThere === next) isThere = () => false
      }
    },
    share: () => Math.min(1, held / HOLDS),
    dispose() {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("blur", letGo)
    },
  }
}
