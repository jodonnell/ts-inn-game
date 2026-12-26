/**
 * After a stall, the game goes on from here instead of catching up on it all. Sped
 * up, it is as many times more.
 */
const MAX_STEPS_AT_ONCE = 5

/** Turns real time, in milliseconds, into steps of a fixed length. */
export type FixedStepClock = Readonly<{
  /** Counts from `now`, with some of a step already gone by: from 0 to 1. */
  reset: (now: number, alpha?: number) => void
  /** Runs the steps that are due by `now`. Within a step, it does nothing. */
  advance: (now: number) => void
  /** How much of a step has gone by since the last one, from 0 to 1. */
  alpha: (now: number) => number
}>

export const createFixedStepClock = (
  stepMs: number,
  step: () => void,
  /** How many times as fast as real time it goes now. */
  speed: () => number = () => 1,
): FixedStepClock => {
  let last = 0
  /** Time gone by that no step has been run for. */
  let backlog = 0
  let isStepping = false

  return {
    reset(now, alpha = 0) {
      last = now
      backlog = alpha * stepMs
    },
    advance(now) {
      if (isStepping) return
      backlog += Math.max(0, now - last) * speed()
      last = now
      const due = Math.floor(backlog / stepMs)
      backlog %= stepMs
      const steps = Math.min(due, MAX_STEPS_AT_ONCE * speed())
      isStepping = true
      try {
        for (let i = 0; i < steps; i += 1) step()
      } finally {
        isStepping = false
      }
    },
    // It may be asked for a little before the last time it counted.
    alpha: (now) =>
      Math.max(0, Math.min(1, (backlog + (now - last) * speed()) / stepMs)),
  }
}
