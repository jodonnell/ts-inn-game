import { seedRandom } from "./random"
import type { Place, Rect, World } from "./world"

export type Player = Readonly<{
  id: string
  place: Place
  /**
   * How many steps until holding interact works on jobs, or 0 if it already
   * does. While it is above 0, letting go taps. It is missing when interact is
   * up, and when its press has tapped: holding on then does nothing.
   */
  workIn?: number
}>

/** What can change about a bed or leak. */
export type FixtureState = Readonly<{
  /** It needs no work now: the bed is made, or the leak contained. */
  done: boolean
  /** How many steps of work it has had towards being done, or 0 once it is. */
  work: number
}>

/** Mud on the floor, to clean away. It never blocks walking. */
export type Mud = Place &
  Rect &
  Readonly<{
    /** Unique among all the mud and fixtures. */
    id: string
    /** How many steps of work it has had. Once cleaned, it is gone. */
    work: number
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
  /** In every room, oldest first. */
  mud: readonly Mud[]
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
        room.fixtures.map(({ id, startsDone }) => [
          id,
          { done: startsDone, work: 0 },
        ]),
      ),
    ),
    mud: [],
  }
}
