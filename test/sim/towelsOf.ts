import type { GameState } from "@/src/sim/state"

/** Towels from the closet, each in the hands of one of these players. */
export const towelsOf = (...ids: string[]): GameState["towels"] =>
  Object.fromEntries(
    ids.map((by, i) => [`towel-${i + 1}`, { kind: "carried", by }]),
  )
