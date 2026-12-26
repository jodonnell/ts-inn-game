import type { GameState } from "../state"
import { beatOf, hasDone } from "./deeds"

/*
 * What there has been between the inn and Dot Marsh, for whatever goes by it: see dot.ts.
 */

type Has = Pick<GameState, "stories">

/** Whether her taxi was seen to when it broke down. */
export const wasHelped = (state: Has): boolean =>
  hasDone(state, "dot-2", "lent") || hasDone(state, "dot-2", "lyleMends")

/** Whether she was told who the man in the hat was, who must have been here before that. */
export const knowsOfHat = (state: Has): boolean => {
  const [hat, asked] = [beatOf(state, "affair-1"), beatOf(state, "dot-1")]
  return (
    hat !== undefined &&
    asked !== undefined &&
    hat.day < asked.day &&
    asked.did.includes("dotTold")
  )
}

/** Whether the taxi stands out front and doesn't drive, and nobody has seen to it. */
export const isTaxiBroken = (state: Has, today: number): boolean =>
  beatOf(state, "dot-2")?.day === today && !wasHelped(state)

/** Whether Lyle is at it all day. */
export const mendsTaxi = (state: Has, today: number): boolean =>
  beatOf(state, "dot-2")?.day === today && hasDone(state, "dot-2", "lyleMends")

/** Whether she has left her sign, and sends somebody every week. */
export const isRemembered = (state: Has): boolean =>
  beatOf(state, "dot-4")?.over === true &&
  hasDone(state, "dot-4", "onTheHouse") &&
  wasHelped(state)
