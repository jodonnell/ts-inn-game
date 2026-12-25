import { timeOf } from "./sim/clock"
import { CONFIG, type Config } from "./sim/config"
import { innWorld } from "./sim/rooms"
import { createGame, type GameState } from "./sim/state"

/*
 * What goes wrong by chance on later days, at once: for the dev build, with `?trouble=`
 * and its name. It isn't in the game that players get.
 */

/** Of how many minutes after the game has begun. */
const SOON = 5

/** What each brings, by its name, at a time. */
const TROUBLES: Readonly<
  Record<string, (at: number) => Partial<GameState["troubles"]>>
> = {
  snowballs: (at) => ({ snowAt: at }),
}

/** A new game for one player, who is at the desk, with this trouble soon to come, or null for no such one. */
export const startTrouble = (
  name: string | null,
  playerId: string,
  config: Config = CONFIG,
): GameState | null => {
  if (name === null || !Object.hasOwn(TROUBLES, name)) return null
  const game = createGame(innWorld, { seed: 1, players: [playerId] })
  const at = Math.floor(timeOf(game, config)) + SOON
  return {
    ...game,
    players: [{ id: playerId, place: innWorld.desk }],
    troubles: { ...game.troubles, day: 0, ...TROUBLES[name](at) },
  }
}
