import type { Away } from "./input"
import type { Player } from "./state"

/*
 * A player whose window is gone keeps their place in the inn, and what they
 * carry, for when they are back. Nobody else waits for them meanwhile.
 */

/**
 * The player while they are away: they stand still, and do nothing. The report
 * stays open for them, and a towel in their hand, unless they are gone for good:
 * whoever comes in their place wasn't there for what it tells, and the towel is
 * back on its shelves.
 */
export const goAway = (player: Player, how: Away): Player => {
  const { id, place, away, reads, towel } = player
  const keeps = how === "briefly"
  const gone: Player = {
    ...{ id, place, away: true },
    ...(keeps && reads !== undefined && { reads }),
    ...(keeps && towel && { towel }),
  }
  const isStill =
    away && Object.keys(player).length === Object.keys(gone).length
  return isStill ? player : gone
}

/** The same player once somebody plays them again. */
export const comeBack = (player: Player): Player => {
  if (!player.away) return player
  const { away: _, ...back } = player
  void _
  return back
}
