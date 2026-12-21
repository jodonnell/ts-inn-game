import type { GameState } from "@/src/sim/state"

/**
 * This litter with only what `isLying` says still where it was, and all else
 * put away.
 */
export const lyingOnly = (
  litter: GameState["litter"],
  isLying: (id: string) => boolean = () => false,
): GameState["litter"] =>
  Object.fromEntries(
    Object.entries(litter).map(([id, at]) => [
      id,
      isLying(id) ? at : { kind: "putAway" },
    ]),
  )
