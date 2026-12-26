import type { GameState } from "../state"
import { beatOf } from "./deeds"

/*
 * What the bank lets the inn off by how the visit of its director went: see bank.ts.
 */

/** From which day on, and one part of how many of the mortgage of each. */
export const reliefOf = (
  state: Pick<GameState, "stories">,
): Readonly<{ from: number; parts: number }> | undefined => {
  const beat = beatOf(state, "bank-3")
  if (!beat) return undefined
  const from = beat.day + 1
  if (beat.did.includes("covered")) return { from, parts: 3 }
  return beat.did.includes("booksRight") ? { from, parts: 6 } : undefined
}
