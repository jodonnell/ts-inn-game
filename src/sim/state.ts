import { seedRandom } from "./random"
import type { Place, World } from "./world"

export type Player = Readonly<{ id: string; place: Place }>

/** What can change about a bed or leak. */
export type FixtureState = Readonly<{
  /** It needs no work now: the bed is made, or the leak contained. */
  done: boolean
}>

/**
 * Everything that changes during a game. It is plain JSON data, so it can be
 * sent, saved and compared, and read-only: `tick` makes the next one.
 */
export type GameState = Readonly<{
  /** How many steps have run. */
  step: number
  /** The random number generator: see random.ts. */
  random: number
  players: readonly Player[]
  /** Every fixture of every room, by its id. */
  fixtures: Readonly<Record<string, FixtureState>>
}>

export type GameOptions = Readonly<{
  seed: number
  /** The id of each player. */
  players: readonly string[]
}>

/** A new game, with every player where players start. */
export const createGame = (
  world: World,
  { seed, players }: GameOptions,
): GameState => {
  if (new Set(players).size < players.length) {
    throw new Error(`Two players have the same id: ${players.join(", ")}`)
  }
  return {
    step: 0,
    random: seedRandom(seed),
    players: players.map((id) => ({ id, place: world.playerStart })),
    fixtures: Object.fromEntries(
      Object.values(world.maps).flatMap((room) =>
        room.fixtures.map(({ id, startsDone }) => [id, { done: startsDone }]),
      ),
    ),
  }
}
