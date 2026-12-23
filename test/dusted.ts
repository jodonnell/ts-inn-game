import type { GameState } from "@/src/sim/state"
import type { World } from "@/src/sim/world"

/** Longer than any test goes on, in minutes since the game's first midnight. */
const NEVER = 1_000_000

/**
 * The state of an inn in which nothing is left to do of what is run down about it, as it is
 * nearly everywhere: for tests of what else there is to do somewhere.
 */
export const dusted = ({
  rooms,
}: World): Pick<GameState, "webs" | "boards"> => ({
  webs: Object.fromEntries(
    Object.values(rooms).flatMap(({ webs = [] }) =>
      webs.map(({ id }) => [id, { backAt: NEVER }]),
    ),
  ),
  boards: Object.fromEntries(
    Object.values(rooms).flatMap(({ boards = [] }) =>
      boards
        .filter(({ kind }) => kind !== "mended")
        .map(({ id }) => [id, "mended" as const]),
    ),
  ),
})

/** The same inn with nothing run down about it, wherever it is. */
export const wellKept = (world: World): World => ({
  ...world,
  rooms: Object.fromEntries(
    Object.entries(world.rooms).map(([name, room]) => [
      name,
      { ...room, webs: [], boards: [] },
    ]),
  ),
})
