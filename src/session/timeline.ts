import { CONFIG } from "@/src/sim/config"
import type { GameState } from "@/src/sim/state"
import type { GameFrame } from "./localGame"

/**
 * How many steps behind the last state it draws, on average half a step more.
 * Later states have so long to come before the picture has to wait for them.
 */
const DELAY = 1
/** This many steps from where it should be, it goes there at once. */
const FAR = 5
/** How much faster or slower time goes for each step it is off, and at most. */
const EASE = 0.1
const MOST_EASE = 0.2
/** States to keep. Only the last few are ever drawn. */
const KEPT = 20

/**
 * The states that came from another window, to be drawn evenly although they
 * come unevenly. It draws a little in the past, between two it already has.
 */
export type Timeline = Readonly<{
  /** Ignores a state that isn't newer than the last, and then returns false. */
  add: (state: GameState) => boolean
  latest: () => GameState
  /** What to draw at a time, in milliseconds. */
  sample: (now: number) => GameFrame
}>

export const createTimeline = (first: GameState): Timeline => {
  let states = [first]
  const latest = () => states[states.length - 1]
  /** The moment of the game that is drawn, in steps. */
  let drawn = first.step
  let before: number | null = null

  return {
    add(state) {
      if (state.step <= latest().step) return false
      states = [...states, state].slice(-KEPT)
      return true
    },
    latest,
    sample(now) {
      const passed =
        (Math.max(0, now - (before ?? now)) * CONFIG.stepsPerSecond) / 1000
      before = now
      const wanted = latest().step - DELAY
      const off = wanted - (drawn + passed)
      const ease = Math.max(-MOST_EASE, Math.min(MOST_EASE, off * EASE))
      // After a pause it can be far behind, but it never goes back.
      drawn = off > FAR ? wanted : drawn + passed * (1 + ease)
      drawn = Math.min(drawn, latest().step)

      const next = states.findIndex(({ step }) => step >= drawn)
      const current = states[next]
      const previous = states[Math.max(0, next - 1)]
      if (previous === current) return { previous, current, alpha: 1 }
      const alpha = (drawn - previous.step) / (current.step - previous.step)
      return { previous, current, alpha: Math.max(0, alpha) }
    },
  }
}
