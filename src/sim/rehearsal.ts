import { minutesAt, playStepAt } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=sleepwalker` in the address, never in the game as players have it. The day
 * before has gone by with nobody doing anything.
 */

/** How many minutes before it a game begins. */
const AHEAD = 4

/** Two guests sleep in the first night of this game, each in a room of their own. */
const SEED = 2

const rehearseSleepwalker = (
  world: World,
  players: readonly string[],
): GameState => {
  const walkAt = CONFIG.troubles.sleepwalk.comes.from
  let state = createGame(world, { seed: SEED, players })
  while (minutesAt(playStepAt(state), CONFIG) < walkAt - AHEAD)
    state = tick(world, state, {})
  // They went to bed by themselves, and have read what came with that.
  const asleep = state.players.map(({ reads: _, ...player }) => {
    void _
    return player
  })
  const troubles = { ...state.troubles, walkAt }
  return { ...state, players: asleep, troubles }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseSleepwalker>> = {
  sleepwalker: rehearseSleepwalker,
}

/** A game just before a trouble of this name, if there is one. */
export const rehearsalOf = (
  world: World,
  trouble: string,
  players: readonly string[],
): GameState | undefined =>
  Object.hasOwn(REHEARSALS, trouble)
    ? REHEARSALS[trouble](world, players)
    : undefined
