import type { GameState } from "@/src/sim/state"

/** The same data with each name in it changed, whatever has it, or goes by it. */
const renamed = (data: unknown, nameOf: (name: string) => string): unknown => {
  if (typeof data === "string") return nameOf(data)
  if (typeof data !== "object" || data === null) return data
  if (Array.isArray(data)) return data.map((each) => renamed(each, nameOf))
  return Object.fromEntries(
    Object.entries(data).map(([field, each]) => [
      nameOf(field),
      renamed(each, nameOf),
    ]),
  )
}

/**
 * The same game with its two players the other way round: each has the other's
 * id and turn, and is where they were, with what they had. So whoever keeps it
 * is its first player. It goes by their names alone, wherever they stand, so nobody who adds to
 * the state has anything to do here.
 */
export const swapPlayers = (state: GameState): GameState => {
  const [one, two] = state.players.map(({ id }) => id)
  const swapped = renamed(state, (name) =>
    name === one ? two : name === two ? one : name,
  ) as GameState
  return { ...swapped, players: swapped.players.toReversed() }
}
