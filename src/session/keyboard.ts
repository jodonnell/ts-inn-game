import type { Action, InputDevice } from "./controls"

/** By where a key is, not what it types, so WASD keeps its shape on any layout. */
const KEYS: ReadonlyMap<string, Action> = new Map([
  ["ArrowUp", "up"],
  ["ArrowDown", "down"],
  ["ArrowLeft", "left"],
  ["ArrowRight", "right"],
  ["KeyW", "up"],
  ["KeyS", "down"],
  ["KeyA", "left"],
  ["KeyD", "right"],
  ["KeyE", "interact"],
])

export const createKeyboard = (): InputDevice => {
  /** Which key holds which action, as two keys can hold the same one. */
  const held = new Map<string, Action>()
  const pressed = new Set<Action>()
  /** Walking keys that may still be down, which they show by repeating. */
  const unsure = new Set<string>()

  const release = () => {
    held.clear()
    unsure.clear()
    pressed.clear()
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const action = KEYS.get(event.code)
    // Shortcuts like Cmd+D are the browser's.
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return
    event.preventDefault()
    if (event.repeat) {
      if (unsure.has(event.code)) held.set(event.code, action)
      return
    }
    held.set(event.code, action)
    pressed.add(action)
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
      const taken = new Set(pressed)
      pressed.clear()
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
