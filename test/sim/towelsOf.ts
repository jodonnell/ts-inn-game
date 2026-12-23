import type { GameState, Loose, Towels } from "@/src/sim/state"

/** Clean towels from the closet, each in the hands of one of these players. */
export const towelsOf = (...ids: string[]): GameState["towels"] =>
  Object.fromEntries(ids.map((by, i) => [`towel-${i + 1}`, inHandOf(by)]))

/** Towels like this in somebody's hands. */
export const inHandOf = (
  by: string,
  is: Towels["is"] = "clean",
  count = 1,
): Towels => ({ kind: "carried", by, is, count })

/** A clean one, wherever it is. */
export const aTowel = <T extends Loose>(at: T) =>
  ({ ...at, is: "clean", count: 1 }) as const
