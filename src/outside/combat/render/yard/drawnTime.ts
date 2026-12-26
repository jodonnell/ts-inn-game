import { STEPS_PER_SECOND } from "@/src/shared/sim/pace"

/** Further off than this many steps, it goes there at once. */
const FAR = 5
/** How much faster or slower time goes for each step it is off, and at most. */
const EASE = 0.6
const MOST = 0.9

type Now = Readonly<{
  /** The last step of the game, and how much of the next has gone by. */
  step: number
  alpha: number
  /** When the picture is drawn, in ms. */
  at: number
  /** Everything stands still for a moment. */
  isHeld: boolean
}>

/**
 * The moment of a fight that is drawn, in steps. It is ahead of the last step, as whoever
 * aims can't wait for the next one, and it never goes back: a friend's window puts itself
 * right by a step now and then, and after a hit all may stand still for a moment.
 */
export const createDrawnTime = () => {
  let drawn: number | null = null
  let before = 0
  return ({ step, alpha, at, isHeld }: Now): number => {
    const passed = (Math.max(0, at - before) * STEPS_PER_SECOND) / 1000
    before = at
    const wanted = step + alpha
    if (drawn === null || Math.abs(wanted - drawn) > FAR + passed)
      return (drawn = wanted)
    if (isHeld) return drawn
    const off = wanted - (drawn + passed)
    const ease = Math.max(-MOST, Math.min(MOST, off * EASE))
    return (drawn += passed * (1 + ease))
  }
}
