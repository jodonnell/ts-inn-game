import { TURN } from "@/src/outside/combat/sim/yard/geometry"

/** What is pressed or held in a fight, besides walking. */
export type FightAction =
  | "shoot"
  | "roll"
  /** Whatever is held for something, as to help up who lies beside one. */
  | "help"
  | "reload"
  /**
   * What one takes in hand: the pistol, the knife, what one has found, the next one or the one
   * before, and the last one. And a bandage: see arms.ts in ../sim/raid.
   */
  | "first"
  | "second"
  | "third"
  | "next"
  | "previous"
  | "swap"
  | "bind"
  | "run"

type Spot = Readonly<{ x: number; y: number }>

/** A device in a fight. Where it aims is asked for in each step and picture. */
export type FightDevice = Readonly<{
  held: () => ReadonlySet<FightAction>
  takePressed: () => readonly FightAction[]
  release: () => void
  dispose: () => void
}>

const KEYS: ReadonlyMap<string, FightAction> = new Map([
  ["Space", "roll"],
  // What Steam's desktop layout sends for A
  ["Enter", "help"],
  ["NumpadEnter", "help"],
  ["KeyE", "help"],
  ["KeyR", "reload"],
  ["KeyQ", "swap"],
  ["Digit1", "first"],
  ["Digit2", "second"],
  ["Digit3", "third"],
  ["KeyF", "bind"],
  ["ShiftLeft", "run"],
  ["ShiftRight", "run"],
])
const MOUSE: ReadonlyMap<number, FightAction> = new Map([
  [0, "shoot"],
  [2, "roll"],
])

/** The wheel has come to rest after so long without an event, in ms. */
const WHEEL_MS = 140

/** Whether a press goes to something on the screen, and not to the fight. */
const isForScreen = ({ target }: Event) =>
  target instanceof Element &&
  target.closest("a, button, input, summary, [role=dialog]") !== null

/** The keys and the mouse, for as long as `isOn` says so. */
export const createFightKeys = (
  isOn: () => boolean,
  onMove: (spot: Spot) => void,
  now: () => number,
): FightDevice => {
  const held = new Map<string | number, FightAction>()
  let pressed: FightAction[] = []
  const release = () => {
    held.clear()
    pressed = []
  }
  const goDown = (what: string | number, action: FightAction) => {
    held.set(what, action)
    pressed.push(action)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const action = KEYS.get(event.code)
    if (!isOn() || !action || isForScreen(event)) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    // Or the page scrolls.
    event.preventDefault()
    if (!event.repeat) goDown(event.code, action)
  }
  const onKeyUp = ({ code }: KeyboardEvent) => void held.delete(code)
  const onMouseDown = (event: MouseEvent) => {
    const action = MOUSE.get(event.button)
    if (!isOn() || !action || isForScreen(event)) return
    onMove({ x: event.clientX, y: event.clientY })
    goDown(event.button, action)
  }
  const onMouseUp = ({ button }: MouseEvent) => void held.delete(button)
  const onMouseMove = ({ clientX: x, clientY: y }: MouseEvent) => {
    if (isOn()) onMove({ x, y })
  }
  const onMenu = (event: Event) => {
    if (isOn()) event.preventDefault()
  }
  /** When the wheel was turned last: one turn of it has many events. */
  let wheeledAt = -Infinity
  const onWheel = ({ deltaY }: WheelEvent) => {
    if (!isOn() || deltaY === 0) return
    const at = now()
    if (at - wheeledAt > WHEEL_MS)
      pressed.push(deltaY > 0 ? "next" : "previous")
    wheeledAt = at
  }
  const listeners = [
    ["keydown", onKeyDown],
    ["keyup", onKeyUp],
    ["mousedown", onMouseDown],
    ["mouseup", onMouseUp],
    ["mousemove", onMouseMove],
    ["contextmenu", onMenu],
    ["wheel", onWheel],
    // Neither tells of what is let go.
    ["blur", release],
    ["dragstart", release],
  ] as const
  for (const [type, listener] of listeners)
    window.addEventListener(type, listener as EventListener)
  return {
    held: () => new Set(held.values()),
    takePressed() {
      const taken = pressed
      pressed = []
      return taken
    },
    release,
    dispose() {
      for (const [type, listener] of listeners)
        window.removeEventListener(type, listener as EventListener)
      release()
    },
  }
}

/** The parts of a browser's `Gamepad` that are read. */
type Pad = Readonly<{
  axes: readonly number[]
  buttons: readonly Readonly<{ pressed: boolean }>[]
}>
export type PadOptions = Readonly<{
  gamepads?: () => readonly (Pad | null)[]
  hasFocus?: () => boolean
}>

const BUTTONS: readonly (readonly [number, readonly FightAction[]])[] = [
  [0, ["help"]],
  [1, ["roll"]],
  // X
  [2, ["reload"]],
  // Y
  [3, ["swap"]],
  // The bumpers
  [4, ["previous"]],
  [5, ["next"]],
  // The cross: up, down, left and right
  [12, ["first"]],
  [13, ["bind"]],
  [14, ["second"]],
  [15, ["third"]],
  // The left stick
  [10, ["run"]],
  // The triggers
  [6, ["roll"]],
  [7, ["shoot"]],
]
const CROSS = [12, 13, 14, 15]
/** A stick that is moved less than this is at rest. */
const AT_REST = 0.3

/** The way on the map that a stick points, or null at rest. Up the screen is north-west. */
const wayOfStick = (x = 0, y = 0): number | null =>
  Math.hypot(x, y) < AT_REST
    ? null
    : Math.round((Math.atan2(y, x) / (2 * Math.PI)) * TURN + TURN * 1.875) %
      TURN

export type FightPad = FightDevice &
  Readonly<{
    update: () => void
    /** The ways that the left and the right stick point now. */
    walks: () => number | null
    aims: () => number | null
    /** Whether the cross is held, which walks at the inn and not here. */
    isOnCross: () => boolean
  }>

/** All gamepads as one. */
export const createFightPad = ({
  gamepads = () => navigator.getGamepads?.() ?? [],
  hasFocus = () => document.hasFocus(),
}: PadOptions = {}): FightPad => {
  let held: ReadonlySet<FightAction> = new Set()
  let ignored: ReadonlySet<FightAction> = new Set()
  let pressed: FightAction[] = []
  let [walks, aims]: (number | null)[] = [null, null]
  let isOnCross = false
  const read = () => {
    const down = new Set<FightAction>()
    walks = aims = null
    isOnCross = false
    if (!hasFocus()) return down
    for (const pad of gamepads()) {
      if (!pad) continue
      for (const [button, actions] of BUTTONS)
        if (pad.buttons[button]?.pressed)
          actions.forEach((action) => down.add(action))
      isOnCross ||= CROSS.some((button) => pad.buttons[button]?.pressed)
      walks ??= wayOfStick(pad.axes[0], pad.axes[1])
      aims ??= wayOfStick(pad.axes[2], pad.axes[3])
    }
    return down
  }
  const release = () => {
    ignored = read()
    held = new Set()
    pressed = []
  }
  return {
    update() {
      const down = read()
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
    walks: () => walks,
    aims: () => aims,
    isOnCross: () => isOnCross,
    release,
    dispose: release,
  }
}
