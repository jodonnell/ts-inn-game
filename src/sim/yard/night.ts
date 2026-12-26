import { createGame, type GameState } from "../state"
import type { World } from "../world"
import type { ArenaId } from "./arena"
import { firstYard } from "./create"

/**
 * A game that is a fight in a yard from the start, to try that out: see barTryOut.ts for
 * another such game. The inn stands still behind it, and none of it is ever saved.
 */
export const nightInYard = (
  world: World,
  options: Readonly<{ seed: number; players: readonly string[] }>,
  arena: ArenaId = "front",
): GameState => {
  const game = createGame(world, options)
  return { ...game, yard: firstYard(arena, { ...options, step: game.step }) }
}
