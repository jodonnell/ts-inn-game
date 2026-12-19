import type { Player } from "./state"

/*
 * A player whose window is gone keeps their place in the inn, and the key they
 * carry, for when they are back. Nobody else waits for them meanwhile.
 */

/** The player while they are away: they stand still, and do nothing. */
export const goAway = (player: Player): Player => {
  const { id, place, away } = player
  const isStill = away && Object.keys(player).length === 3
  return isStill ? player : { id, place, away: true }
}

/** The same player once somebody plays them again. */
export const comeBack = (player: Player): Player => {
  if (!player.away) return player
  const { away: _, ...back } = player
  void _
  return back
}
