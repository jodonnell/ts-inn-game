import type { Drone } from "@/src/game/sim/spotter/drone"
import type { PilotInput } from "@/src/game/sim/spotter/input"
import type { InputDevice, InputSource } from "@/src/shared/session/devices"

const KEYS: Readonly<Record<string, 1 | -1>> = {
  ...{ Space: 1, KeyR: 1 },
  ...{ ShiftLeft: -1, ShiftRight: -1, KeyF: -1 },
}
/** For how many steps it climbs for so far on the wheel, and for how many at most. */
const WHEEL = { by: 0.05, most: 12 }

export type Pilot = InputSource &
  Readonly<{
    ring: () => void
    /** Has this be said with the next input. */
    say: (choice: string) => void
    dispose: () => void
  }>

/**
 * How the drone is flown: over the ground by what one walks with, up with Space and down with
 * Shift, or by the wheel, or by the bumpers of a gamepad.
 */
export const createPilot = (
  base: InputSource,
  gamepad: Pick<InputDevice, "held">,
  page: EventTarget = window,
  /** Whether nothing can be set off or searched just now: see pause.ts. */
  isHeld: () => boolean = () => false,
): Pilot => {
  const held = new Set<string>()
  let rings = false
  let says: string | null = null
  /** What is left of a turn of the wheel, in steps: below zero for down. */
  let wheeled = 0
  const release = () => {
    held.clear()
    wheeled = 0
    rings = false
  }
  const onDown = (event: Event) => {
    const { code } = event as KeyboardEvent
    if (!KEYS[code]) return
    // Space would press a button that was clicked before.
    event.preventDefault()
    held.add(code)
  }
  const onUp = (event: Event) => void held.delete((event as KeyboardEvent).code)
  const onWheel = (event: Event) => {
    const next = wheeled + (event as WheelEvent).deltaY * WHEEL.by
    wheeled = Math.max(-WHEEL.most, Math.min(WHEEL.most, next))
  }
  // It hides which keys are let go while it is open, and the drone would fly on.
  const onMenu = (event: Event) => event.preventDefault()
  const all = [
    ["keydown", onDown],
    ["keyup", onUp],
    ["wheel", onWheel],
    ["blur", release],
    ["contextmenu", onMenu],
  ] as const
  for (const [type, listener] of all) page.addEventListener(type, listener)

  const climbing = () => {
    const pad = gamepad.held()
    const by =
      [...held].reduce((sum, code) => sum + KEYS[code], 0) +
      Number(pad.has("zoomOut")) -
      Number(pad.has("zoomIn"))
    if (by !== 0) return Math.sign(by)
    if (Math.abs(wheeled) < 1) return (wheeled = 0)
    const way = Math.sign(wheeled)
    wheeled -= way
    return way
  }
  return {
    update: base.update,
    takeInput(told): PilotInput {
      const { runs: _, interactPressed, ...input } = base.takeInput(told)
      void _
      const by = climbing()
      const isRinging = (rings || interactPressed) && !isHeld()
      const choice = says ?? input.choice
      rings = false
      says = null
      return {
        ...{ ...input, interactPressed: isRinging, choice },
        ...(by !== 0 && { climbs: by > 0 ? 1 : -1 }),
      }
    },
    release() {
      release()
      base.release()
    },
    ring: () => void (rings = true),
    say: (choice) => void (says = choice),
    dispose() {
      for (const [type, listener] of all)
        page.removeEventListener(type, listener)
    },
  }
}

type Place = Pick<Drone, "x" | "y" | "up">
/** Where the camera is, so far from one step to the next. */
export const droneBetween = (was: Place, is: Place, alpha: number): Place => {
  const at = (key: keyof Place) => was[key] + (is[key] - was[key]) * alpha
  return { x: at("x"), y: at("y"), up: at("up") }
}
