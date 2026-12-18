import { CONFIG } from "./config"
import type { LineId } from "./dialogue"
import { openingGuests } from "./opening"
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
  /**
   * The conversation they are in: the guest's id, and the line being said. It
   * is missing when they aren't talking. Nobody else can talk to that guest.
   */
  talk?: Readonly<{ guest: string; line: LineId }>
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

/** The rack, where the key hangs on its hook, or the person carrying it. */
export type KeyHolder =
  "rack" | Readonly<{ kind: "player" | "guest"; id: string }>

/** Who has the key of each guest room, by the name of the room's map. */
export type Keys = Readonly<Record<string, KeyHolder>>

/** Someone staying at the inn, or hoping to. Players walk through them. */
export type Guest = Readonly<{
  id: string
  /** Where their feet are. */
  place: Place
  /**
   * What they are doing. They wait at the desk to be given a room, walk to it
   * and inspect it. They stay if it has no leak, and otherwise return to the
   * desk and complain there.
   */
  plan: "wait" | "walk" | "inspect" | "stay" | "return" | "complain"
  /** The room they were given last, by the name of its map. */
  room: string | null
  /** They were given another room after their first. */
  moved: boolean
  /** How many steps they have looked at a leak in their room, inspecting it. */
  looked: number
  /** They leave mud as they walk through the hallway. */
  wet: boolean
  /** How far they have walked since they last left mud. */
  sinceMud: number
}>

/** Money taken from a guest for a room, by the name of the room's map. */
export type Payment = Readonly<{ guest: string; room: string; amount: number }>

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
  /** The only record of who holds a key: it isn't on the player too. */
  keys: Keys
  /** In every room, oldest first. */
  mud: readonly Mud[]
  guests: readonly Guest[]
  /** Oldest first. */
  payments: readonly Payment[]
}>

export type GameOptions = Readonly<{
  seed: number
  /** The id of each player. */
  players: readonly string[]
}>

/**
 * A new game, with a guest waiting. The first player is where players start,
 * and each other one a tile further right, so that nobody hides another.
 */
export const createGame = (
  world: World,
  { seed, players }: GameOptions,
): GameState => {
  const { playerStart } = world
  const placeOf = (index: number) => ({
    ...playerStart,
    x: playerStart.x + index * CONFIG.unitsPerTile,
  })
  if (new Set(players).size < players.length) {
    throw new Error(`Two players have the same id: ${players.join(", ")}`)
  }
  return {
    step: 0,
    random: seedRandom(seed),
    players: players.map((id, index) => ({ id, place: placeOf(index) })),
    fixtures: Object.fromEntries(
      Object.values(world.maps).flatMap((room) =>
        room.fixtures.map(({ id, startsDone }) => [
          id,
          { done: startsDone, work: 0 },
        ]),
      ),
    ),
    keys: Object.fromEntries(
      Object.keys(world.guestRooms).map((room) => [room, "rack"]),
    ),
    mud: [],
    guests: openingGuests(world),
    payments: [],
  }
}
