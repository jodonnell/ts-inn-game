import type { GameState, KeyHolder } from "@/src/sim/state"

/**
 * The same game with its two players the other way round: each has the other's
 * id and turn, and is where they were, with what they had. So whoever keeps it
 * is its first player.
 */
export const swapPlayers = (state: GameState): GameState => {
  const [one, two] = state.players
  const other = (id: string) => (id === one.id ? two.id : one.id)
  const swapped = (holder: KeyHolder): KeyHolder =>
    holder === "rack" || holder.kind === "guest"
      ? holder
      : { ...holder, id: other(holder.id) }
  return {
    ...state,
    keys: Object.fromEntries(
      Object.entries(state.keys).map(([room, holder]) => [
        room,
        swapped(holder),
      ]),
    ),
    litter: Object.fromEntries(
      Object.entries(state.litter).map(([id, at]) => [
        id,
        at.kind === "carried" ? { ...at, by: other(at.by) } : at,
      ]),
    ),
    players: [
      { ...two, id: one.id },
      { ...one, id: two.id },
    ],
  }
}
