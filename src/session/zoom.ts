import type { Action } from "@/src/shared/session/devices"
import type { Controls } from "./controls"

/**
 * How close up a player looks at the inn. It is only for their own window, and
 * no part of the game.
 */
export type Zoom = Readonly<{
  /** How many times as large as usual everything is wanted. */
  level: () => number
  /** Stops listening. */
  dispose: () => void
}>

const USUAL = 1
const FURTHEST = 0.5
const CLOSEST = 3

/** How many times closer a notch of the wheel goes, or a press of a key. */
const STEP = 1.15

/** How many steps closer each key goes, or null for back to the usual. */
const KEYS: ReadonlyMap<string, number | null> = new Map([
  // By where they are, as in `keyboard.ts`: they type C, R and L in Dvorak.
  ["KeyI", 1],
  ["KeyO", null],
  ["KeyP", -1],
])

/** The same for what a gamepad's buttons do. */
const ACTIONS: ReadonlyMap<Action, number | null> = new Map([
  ["zoomIn", 1],
  ["zoomUsual", null],
  ["zoomOut", -1],
])

/** How far a notch of a usual wheel scrolls, in pixels. */
const NOTCH = 100
/** How many pixels a line and a page count for: some wheels go by those. */
const PIXELS = { line: 33, page: 100 }

const pixelsOf = ({ deltaX, deltaY, deltaMode, shiftKey }: WheelEvent) => {
  // Browsers turn it sideways while Shift is down, which is how one runs.
  const delta = deltaY || (shiftKey ? deltaX : 0)
  if (deltaMode === WheelEvent.DOM_DELTA_LINE) return delta * PIXELS.line
  if (deltaMode === WheelEvent.DOM_DELTA_PAGE) return delta * PIXELS.page
  return delta
}

/**
 * Whether a menu or a page is over the game, which the wheel scrolls. What is
 * inert is none: see `ReportWarmUp.tsx`.
 */
const isCovered = () =>
  document.querySelector('[aria-modal="true"]:not([inert] *)') !== null

/**
 * Goes by the mouse wheel, the keys and a gamepad, from the usual zoom on, but for while the
 * inn isn't shown: they do other things out in the street.
 */
export const createZoom = (
  { watchPresses }: Pick<Controls, "watchPresses">,
  isShown: () => boolean = () => true,
): Zoom => {
  let level = USUAL
  const goCloser = (steps: number) => {
    level = Math.min(CLOSEST, Math.max(FURTHEST, level * STEP ** steps))
  }
  const isOff = () => !isShown() || isCovered()
  const take = (steps: number | null) => {
    if (steps === null) level = USUAL
    else goCloser(steps)
  }
  const onWheel = (event: WheelEvent) => {
    // With Ctrl, as when pinching a trackpad, it is the browser's own zoom.
    if (event.ctrlKey || event.metaKey || isOff()) return
    goCloser(-pixelsOf(event) / NOTCH)
  }
  const onKeyDown = (event: KeyboardEvent) => {
    const steps = KEYS.get(event.code)
    if (steps === undefined) return
    if (event.ctrlKey || event.metaKey || event.altKey) return
    if (event.target instanceof HTMLInputElement || isOff()) return
    take(steps)
  }
  window.addEventListener("wheel", onWheel, { passive: true })
  window.addEventListener("keydown", onKeyDown)
  const stop = watchPresses((action) => {
    const steps = ACTIONS.get(action)
    if (steps !== undefined && !isOff()) take(steps)
  })

  return {
    level: () => level,
    dispose() {
      stop()
      window.removeEventListener("wheel", onWheel)
      window.removeEventListener("keydown", onKeyDown)
    },
  }
}
