import { MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import { CONFIG } from "./config"
import { createGame, type GameState } from "./state"
import { tick } from "./tick"
import type { World } from "./world"

/*
 * Games that begin just before something goes wrong that seldom does, to try it out:
 * `?trouble=bees` in the address, never in the game as players have it. The days before
 * have gone by with nobody doing anything.
 */

/** How many minutes before it a game begins. */
const AHEAD = 5
const SEED = 2
/** Late in the morning, as most guests are up in their rooms. */
const BEES_AT = 11 * 60

const rehearseBees = (world: World, players: readonly string[]): GameState => {
  const day = CONFIG.troubles.fromDay
  const beesAt = day * MINUTES_PER_DAY + BEES_AT
  let state = createGame(world, { seed: SEED, players })
  while (minutesAt(playStepAt(state), CONFIG) < beesAt - AHEAD)
    state = tick(world, state, {})
  const { random } = state.troubles
  return { ...state, troubles: { random, day, beesAt } }
}

const REHEARSALS: Readonly<Record<string, typeof rehearseBees>> = {
  bees: rehearseBees,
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
