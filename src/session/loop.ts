import { CONFIG } from "@/src/sim/config"
import { createFixedStepClock } from "./fixedStep"

/** The time, and the browser's frames. Tests pass their own. */
export type LoopTime = Readonly<{
  /** The time in milliseconds. */
  now?: () => number
  /** Calls back before the next drawing. Returns a function that cancels it. */
  scheduleFrame?: (callback: () => void) => () => void
}>

type LoopOptions = LoopTime &
  Readonly<{
    /** Called as it starts, and each time it goes on after a pause. */
    onRun: () => void
    /** Called in every frame, before the steps that are due. */
    onFrame: () => void
    step: () => void
  }>

/** Runs the game's fixed steps, except while the page is hidden. */
export type Loop = Readonly<{
  start: () => void
  stop: () => void
  /** Runs the steps that are due. A view may draw before the loop's own frame. */
  advance: () => void
  /** How much of a step has gone by since the last one, from 0 to 1. */
  alpha: () => number
}>

const nextAnimationFrame = (callback: () => void) => {
  const id = requestAnimationFrame(callback)
  return () => cancelAnimationFrame(id)
}

export const createLoop = ({
  onRun,
  onFrame,
  step,
  now = () => performance.now(),
  scheduleFrame = nextAnimationFrame,
}: LoopOptions): Loop => {
  /** It is missing while the loop isn't running. */
  let cancelFrame: (() => void) | null = null
  /** How far drawing had got when the loop last stopped running. */
  let stoppedAlpha = 0

  const clock = createFixedStepClock(1000 / CONFIG.stepsPerSecond, () => {
    // A step may have stopped it while it was catching up.
    if (cancelFrame) step()
  })

  const advance = () => {
    if (!cancelFrame) return
    onFrame()
    clock.advance(now())
  }
  const runFrame = () => {
    const thisFrame = cancelFrame
    try {
      advance()
    } finally {
      // Not if it was stopped, even if it was started again: that has its own.
      if (cancelFrame && cancelFrame === thisFrame) {
        cancelFrame = scheduleFrame(runFrame)
      }
    }
  }
  const run = () => {
    if (cancelFrame) return
    onRun()
    clock.reset(now(), stoppedAlpha)
    cancelFrame = scheduleFrame(runFrame)
  }
  const pause = () => {
    if (!cancelFrame) return
    stoppedAlpha = clock.alpha(now())
    cancelFrame()
    cancelFrame = null
  }
  const runIfSeen = () =>
    document.visibilityState === "hidden" ? pause() : run()

  return {
    start() {
      document.addEventListener("visibilitychange", runIfSeen)
      runIfSeen()
    },
    stop() {
      document.removeEventListener("visibilitychange", runIfSeen)
      pause()
    },
    advance,
    alpha: () => (cancelFrame ? clock.alpha(now()) : stoppedAlpha),
  }
}
