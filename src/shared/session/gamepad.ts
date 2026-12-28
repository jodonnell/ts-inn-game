import type { Action, InputDevice } from "./devices"

const BUTTONS = new Map<number, readonly Action[]>([
  [0, ["interact"]],
  // B goes back in a menu, and is for a guest otherwise.
  [1, ["rightWithYou", "back"]],
  // Y
  [3, ["fastForward"]],
  // The bumpers, and the right stick pressed.
  [4, ["zoomOut"]],
  [5, ["zoomIn"]],
  [11, ["zoomUsual"]],
  // The right trigger.
  [7, ["run"]],
  // Start.
  [9, ["menu"]],
  [12, ["answerUp"]],
  [13, ["answerDown"]],
  [14, ["left"]],
  [15, ["right"]],
])
/** How far the stick must be pushed along an axis, where 1 is all the way. */
const STICK_THRESHOLD = 0.5

/** The parts of a browser's `Gamepad` that are read. */
type Pad = Readonly<{
  axes: readonly number[]
  buttons: readonly Readonly<{ pressed: boolean }>[]
}>

type GamepadOptions = Readonly<{
  gamepads?: () => readonly (Pad | null)[]
  hasFocus?: () => boolean
}>

const actionsOf = ({ axes, buttons }: Pad): Action[] => {
  const [x = 0, y = 0] = axes
  return [
    ...buttons.flatMap(({ pressed }, index) =>
      pressed ? (BUTTONS.get(index) ?? []) : [],
    ),
    ...(x <= -STICK_THRESHOLD ? (["left"] as const) : []),
    ...(x >= STICK_THRESHOLD ? (["right"] as const) : []),
    ...(y <= -STICK_THRESHOLD ? (["up"] as const) : []),
    ...(y >= STICK_THRESHOLD ? (["down"] as const) : []),
  ]
}

/**
 * Every connected gamepad, as one. They work in any window that can be seen, so
 * one without focus, like a second player's tab, leaves them alone.
 */
export const createGamepad = ({
  gamepads = () => navigator.getGamepads?.() ?? [],
  hasFocus = () => document.hasFocus(),
}: GamepadOptions = {}): InputDevice => {
  let held: ReadonlySet<Action> = new Set()
  let pressed: Action[] = []
  /** Still down from before everything was let go. */
  let ignored: ReadonlySet<Action> = new Set()

  const readDown = () =>
    new Set(gamepads().flatMap((pad) => (pad ? actionsOf(pad) : [])))

  const release = () => {
    ignored = readDown()
    held = new Set()
    pressed = []
  }

  return {
    update() {
      if (!hasFocus()) return release()
      const down = readDown()
      ignored = ignored.intersection(down)
      const now = down.difference(ignored)
      pressed.push(...now.difference(held))
      held = now
    },
    held: () => held,
    takePressed() {
      const taken = pressed
      pressed = []
      return taken
    },
    release,
    dispose: release,
  }
}
