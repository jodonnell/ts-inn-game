import type { GameState, KeyHolder } from "@/src/sim/state"

/**
 * The same game with its two players the other way round: each has the other's
 * id and turn, and is where they were, with what they had. So whoever keeps it
 * is its first player.
 */
export const swapPlayers = (state: GameState): GameState => {
  const [one, two] = state.players
  const swapped = (holder: KeyHolder): KeyHolder =>
    holder === "rack" || holder.kind === "guest"
      ? holder
      : { ...holder, id: holder.id === one.id ? two.id : one.id }
  return {
    ...state,
    keys: Object.fromEntries(
      Object.entries(state.keys).map(([room, holder]) => [
        room,
        swapped(holder),
      ]),
    ),
    players: [
      { ...two, id: one.id },
      { ...one, id: two.id },
    ],
  }
}
