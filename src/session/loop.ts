import { CONFIG } from "@/src/sim/config"
import { inBackground, type ScheduleTimer } from "./backgroundTimer"
import { createFixedStepClock } from "./fixedStep"

/** The time, and the browser's frames and timers. Tests pass their own. */
export type LoopTime = Readonly<{
  /** The time in milliseconds. */
  now?: () => number
  /** Calls back before the next drawing. Returns a function that cancels it. */
  scheduleFrame?: (callback: () => void) => () => void
  scheduleTimer?: ScheduleTimer
}>

type LoopOptions = LoopTime &
  Readonly<{
    /**
     * Others wait for it, so it goes on while the page is hidden. No frames are
     * drawn then, so a timer wakes it for each step. Whoever draws still calls
     * `advance` first, so what is seen is no later for it.
     */
    keepsGoing?: boolean
    /** Called as it starts, and each time it goes on after a pause. */
    onRun: () => void
    /** Called in every frame or so, before the steps that are due. */
    onFrame: () => void
    step: () => void
  }>

/** Runs the game's fixed steps: while the page is hidden, only if asked to. */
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

const STEP_MS = 1000 / CONFIG.stepsPerSecond

export const createLoop = ({
  keepsGoing = false,
  onRun,
  onFrame,
  step,
  now = () => performance.now(),
  scheduleFrame = nextAnimationFrame,
  scheduleTimer = inBackground,
}: LoopOptions): Loop => {
  /** It cancels the next frame or timer. While the loop isn't running, it is missing. */
  let cancelNext: (() => void) | null = null
  /** How far drawing had got when the loop last stopped running. */
  let stoppedAlpha = 0

  const clock = createFixedStepClock(STEP_MS, () => {
    // A step may have stopped it while it was catching up.
    if (cancelNext) step()
  })

  const scheduleNext = () => {
    if (!keepsGoing) return scheduleFrame(runFrame)
    const left = STEP_MS * (1 - clock.alpha(now()))
    return scheduleTimer(runFrame, Math.max(1, Math.ceil(left)))
  }
  const advance = () => {
    if (!cancelNext) return
    onFrame()
    clock.advance(now())
  }
  const runFrame = () => {
    const thisOne = cancelNext
    try {
      advance()
    } finally {
      // Not if it was stopped, even if it was started again: that has its own.
      if (cancelNext && cancelNext === thisOne) {
        cancelNext = scheduleNext()
      }
    }
  }
  const run = () => {
    if (cancelNext) return
    onRun()
    clock.reset(now(), stoppedAlpha)
    cancelNext = scheduleNext()
  }
  const pause = () => {
    if (!cancelNext) return
    stoppedAlpha = clock.alpha(now())
    cancelNext()
    cancelNext = null
  }
  const runIfSeen = () =>
    document.visibilityState === "hidden" ? pause() : run()

  return {
    start() {
      if (keepsGoing) return run()
      document.addEventListener("visibilitychange", runIfSeen)
      runIfSeen()
    },
    stop() {
      document.removeEventListener("visibilitychange", runIfSeen)
      pause()
    },
    advance,
    alpha: () => (cancelNext ? clock.alpha(now()) : stoppedAlpha),
  }
}
