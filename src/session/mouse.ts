import type { Action, InputDevice } from "./controls"

const LEFT = 0
const RUN: ReadonlySet<Action> = new Set(["run"])
const NOTHING: ReadonlySet<Action> = new Set()

/**
 * Its left button runs while it is held, wherever it is pressed: that is what
 * Steam's desktop layout sends for a gamepad's right trigger.
 */
export const createMouse = (): InputDevice => {
  let isDown = false
  const release = () => {
    isDown = false
  }
  const onDown = ({ button }: MouseEvent) => {
    if (button === LEFT) isDown = true
  }
  const onUp = ({ button }: MouseEvent) => {
    if (button === LEFT) release()
  }

  window.addEventListener("mousedown", onDown)
  window.addEventListener("mouseup", onUp)
  // Neither tells of the button being let go.
  window.addEventListener("blur", release)
  window.addEventListener("dragstart", release)

  return {
    held: () => (isDown ? RUN : NOTHING),
    // Running is only ever held.
    takePressed: () => [],
    release,
    dispose() {
      window.removeEventListener("mousedown", onDown)
      window.removeEventListener("mouseup", onUp)
      window.removeEventListener("blur", release)
      window.removeEventListener("dragstart", release)
      release()
    },
  }
}
