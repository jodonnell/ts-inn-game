import type { SaidId } from "./dialogue"
import type { Player } from "./state"

/**
 * A player who says something that is no part of a talk, from a step on. In one they don't:
 * what they said there is what the guest replies to.
 */
export const saidAside = (
  player: Player,
  choice: SaidId,
  since: number,
): Player => (player.talk ? player : { ...player, said: { choice, since } })
