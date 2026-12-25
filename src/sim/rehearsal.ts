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
/** Saturday, a day sooner than in a real game, as each takes seconds to go by. */
const DAY = 1
/** For so many days longer than they had meant to. */
const STAY_ON = 3
/** Late in the morning, as most guests are up in their rooms. */
const BEES_AT = 11 * 60

const rehearseBees = (world: World, players: readonly string[]): GameState => {
  const beesAt = DAY * MINUTES_PER_DAY + BEES_AT
  const game = createGame(world, { seed: SEED, players })
  // Who is there at first stays on for this, and the storm leaves their rooms alone.
  const guests = game.guests.map((guest) =>
    guest.wasHere && guest.alarm !== undefined
      ? {
          ...guest,
          checksOut: guest.checksOut + STAY_ON,
          alarm: guest.alarm + STAY_ON * MINUTES_PER_DAY,
        }
      : guest,
  )
  const stormHit = Object.fromEntries(
    Object.keys(world.guestRooms).map((room) => [room, 0]),
  )
  let state: GameState = { ...game, guests, stormHit }
  while (minutesAt(playStepAt(state), CONFIG) < beesAt - AHEAD)
    state = tick(world, state, {})
  const { random } = state.troubles
  return {
    ...state,
    players: state.players.map((player) => ({ ...player, place: world.desk })),
    troubles: { random, day: DAY, beesAt },
  }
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
