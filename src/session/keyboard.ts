import type { Action, InputDevice } from "./controls"

/**
 * By where a key is, not what it types, so WASD keeps its shape on any layout.
 * The arrows' up and down are for answers while there are some: see `Action`.
 */
const KEYS: ReadonlyMap<string, Action> = new Map([
  ["ArrowUp", "answerUp"],
  ["ArrowDown", "answerDown"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["KeyW", "up"],
  ["KeyS", "down"],
  ["KeyA", "left"],
  ["KeyD", "right"],
  ["ShiftLeft", "run"],
  ["ShiftRight", "run"],
  ["KeyE", "interact"],
  // What Steam's desktop layout sends for a gamepad's A.
  ["Enter", "interact"],
  ["NumpadEnter", "interact"],
  ["KeyQ", "rightWithYou"],
  // The key that types U in Dvorak.
  ["KeyF", "fastForward"],
  ["Digit1", "pick1"],
  ["Digit2", "pick2"],
  ["Digit3", "pick3"],
  ["Digit4", "pick4"],
  ["Numpad1", "pick1"],
  ["Numpad2", "pick2"],
  ["Numpad3", "pick3"],
  ["Numpad4", "pick4"],
])

/** Shift and M cheats: see `Action`. M alone is no key of the game. */
const actionOf = ({ code, shiftKey }: KeyboardEvent): Action | undefined =>
  code === "KeyM" && shiftKey ? "cheat" : KEYS.get(code)

const isTyping = ({ target }: KeyboardEvent) =>
  target instanceof HTMLInputElement

/** Whether Enter goes to a button or the like with the focus, which it presses. */
const isPressing = ({ code, target }: KeyboardEvent) =>
  (code === "Enter" || code === "NumpadEnter") &&
  target instanceof Element &&
  target.closest("a, button, summary") !== null

export const createKeyboard = (): InputDevice => {
  /** Which key holds which action, as two keys can hold the same one. */
  const held = new Map<string, Action>()
  let pressed: Action[] = []
  /** Walking keys that may still be down, which they show by repeating. */
  const unsure = new Set<string>()

  const release = () => {
    held.clear()
    unsure.clear()
    pressed = []
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const action = actionOf(event)
    // Shortcuts like Cmd+D are the browser's.
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return
    if (isTyping(event) || isPressing(event)) return
    event.preventDefault()
    if (event.repeat) {
      if (unsure.has(event.code)) held.set(event.code, action)
      return
    }
    held.set(event.code, action)
    pressed.push(action)
  }
  const onKeyUp = ({ code, key }: KeyboardEvent) => {
    if (key === "Meta") {
      // While Cmd is down, a Mac doesn't tell of other keys being let go.
      const walking = [...held].filter(([, action]) => action !== "interact")
      release()
      walking.forEach(([each]) => unsure.add(each))
    }
    held.delete(code)
    unsure.delete(code)
  }

  window.addEventListener("keydown", onKeyDown)
  window.addEventListener("keyup", onKeyUp)
  window.addEventListener("blur", release)

  return {
    held: () => new Set(held.values()),
    takePressed() {
      const taken = pressed
      pressed = []
      return taken
    },
    release,
    dispose() {
      window.removeEventListener("keydown", onKeyDown)
      window.removeEventListener("keyup", onKeyUp)
      window.removeEventListener("blur", release)
      release()
    },
  }
}
