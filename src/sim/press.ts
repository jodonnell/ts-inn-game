import type { Config } from "./config"
import type { PlayerInput } from "@/src/shared/sim/input"
import type { Interactions } from "./interaction"

/** What interact does for a player in one step. */
export type Press = Readonly<{
  action: "tap" | "work" | null
  /** The player's `workIn` after the step. */
  workIn?: number
}>

/**
 * Tells a tap from a hold. What was possible when interact went down decides
 * it: only a tap acts at once, only a hold works at once, and if both were
 * possible, letting go early taps and holding on works.
 *
 * A hold whose press was never seen does nothing. So after lost input, which
 * counts as letting go, it takes a new press to do anything more.
 *
 * Something to say to a guest in passing, or a far door to close, never spends a press: held on,
 * it works on whatever comes in reach.
 */
export const stepPress = (
  workIn: number | undefined,
  { interactPressed, interactHeld, isLate }: PlayerInput,
  { tap, hold }: Interactions,
  config: Config,
): Press => {
  if (interactPressed) {
    const isFarDoor = tap?.kind === "door" && tap.isFar
    const isInPassing = tap?.kind === "greet" || tap?.kind === "calm"
    if ((isInPassing || isFarDoor) && interactHeld)
      return { ...holding(0), action: "tap" }
    if (tap && !(hold && interactHeld)) return { action: "tap" }
    return interactHeld ? holding(tap ? config.tapSteps : 0) : { action: null }
  }
  if (workIn === undefined) return { action: null }
  if (!interactHeld) return { action: workIn > 0 ? "tap" : null }
  return holding(isLate ? workIn : Math.max(0, workIn - 1))
}

const holding = (workIn: number): Press => ({
  action: workIn === 0 ? "work" : null,
  workIn,
})
