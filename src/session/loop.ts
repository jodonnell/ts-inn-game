import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"
import { inBackground, type ScheduleTimer } from "./backgroundTimer"
import { createFixedStepClock } from "./fixedStep"

/** The time, and the browser's frames and timers. Tests pass their own. */
export type LoopTime = Readonly<{
  /** The time in milliseconds. If it is passed, frames are due at it too. */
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
    /** How many times as fast as usual it goes now. If it is missing, once. */
    speed?: () => number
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

/** A frame that was due longer ago than this isn't the one being drawn. */
const LONG_AGO_MS = 100

/**
 * When the frame that is being drawn was due, which is as even as the screen is.
 * The time at which it is drawn is a little later, and never by as much: gone by
 * that, whatever moves would tremble, and all of the picture with the camera.
 * It is the time itself if no frame is being drawn.
 */
export const frameTime = ({ now }: LoopTime): number => {
  if (now) return now()
  const time = performance.now()
  const due = document.timeline?.currentTime
  if (typeof due !== "number") return time
  return due <= time && time - due < LONG_AGO_MS ? due : time
}

const STEP_MS = 1000 / STEPS_PER_SECOND

export const createLoop = ({
  keepsGoing = false,
  onRun,
  onFrame,
  step,
  speed,
  now: ownNow,
  scheduleFrame = nextAnimationFrame,
  scheduleTimer = inBackground,
}: LoopOptions): Loop => {
  const now = ownNow ?? (() => performance.now())
  /** Up to when it has run: a timer may have run it past when a frame was due. */
  let reached = 0
  /** It cancels the next frame or timer. While the loop isn't running, it is missing. */
  let cancelNext: (() => void) | null = null
  /** How far drawing had got when the loop last stopped running. */
  let stoppedAlpha = 0

  const runStep = () => {
    // A step may have stopped it while it was catching up.
    if (cancelNext) step()
  }
  const clock = createFixedStepClock(STEP_MS, runStep, speed)

  const scheduleNext = () => {
    if (!keepsGoing) return scheduleFrame(runFrame)
    const left = STEP_MS * (1 - clock.alpha(now()))
    return scheduleTimer(runFrame, Math.max(1, Math.ceil(left)))
  }
  const advanceTo = (time: number) => {
    if (!cancelNext) return
    onFrame()
    reached = Math.max(reached, time)
    clock.advance(reached)
  }
  const advance = () => advanceTo(frameTime({ now: ownNow }))
  const runFrame = () => {
    const thisOne = cancelNext
    try {
      if (keepsGoing) advanceTo(now())
      else advance()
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
    reached = now()
    clock.reset(reached, stoppedAlpha)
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
    alpha: () =>
      cancelNext ? clock.alpha(frameTime({ now: ownNow })) : stoppedAlpha,
  }
}
