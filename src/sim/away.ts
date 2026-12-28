import type { Away } from "@/src/shared/sim/input"
import type { Player } from "./state"

/*
 * A player whose window is gone keeps their place in the inn, and what they
 * carry, for when they are back. Nobody else waits for them meanwhile.
 */

/**
 * The player while they are away: they stand still, and do nothing. The page
 * they read stays open for them, and they stay in bed, unless they are gone for good: whoever
 * comes in their place wasn't there for that. What they have bought stays theirs.
 */
export const goAway = (player: Player, how: Away): Player => {
  const { id, place, away, reads, page, inBed, sleepsUntil, owns } = player
  const keeps = how === "briefly"
  const gone: Player = {
    ...{ id, place, away: true },
    ...(owns && { owns }),
    // The shop closes for who had it open by day.
    ...(keeps && inBed !== undefined && reads !== undefined && { reads }),
    ...(keeps && inBed !== undefined && page !== undefined && { page }),
    ...(keeps && inBed !== undefined && { inBed }),
    ...(keeps && sleepsUntil !== undefined && { sleepsUntil }),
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
