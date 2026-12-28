import { cartAtHome } from "./cart"
import { CONFIG, type Config } from "./config"
import { untouchedDoors } from "./doors"
import { NO_EXTRAS } from "./extras"
import { seedRandom } from "@/src/shared/sim/random"
import type { GameState, Laundry } from "./state"
import type { World } from "./world"

/*
 * The state that a game starts in.
 */

export type GameOptions = Readonly<{
  seed: number
  /** The id of each player. */
  players: readonly string[]
}>

/** The laundry as a game starts: some spare linen, and nothing in the machines. */
export const firstLaundry = ({ linen: { spares } }: Config): Laundry => ({
  ...{ sheets: spares, towels: spares, lent: {} },
  ...{ washer: null, dryer: null },
})

/**
 * A new game, in an empty inn with all its rooms ready but for those that are boarded up. Each player has a place of their
 * own to start at, unless there are more players than places.
 */
export const createGame = (
  world: World,
  { seed, players }: GameOptions,
): GameState => {
  const { playerStarts } = world
  if (new Set(players).size < players.length) {
    throw new Error(`Two players have the same id: ${players.join(", ")}`)
  }
  return {
    step: 0,
    random: seedRandom(seed),
    players: players.map((id, index) => ({
      id,
      place: playerStarts[index % playerStarts.length],
    })),
    fixtures: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.fixtures.map(({ id, startsDone }) => [
          id,
          { done: startsDone, work: 0 },
        ]),
      ),
    ),
    mice: Object.fromEntries(
      Object.entries(world.guestRooms).flatMap(([room, { mouse }]) =>
        mouse ? [[room, "notYet"]] : [],
      ),
    ),
    litter: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.litter.map(({ id, x, y, startsAway }) => [
          id,
          startsAway ? { kind: "putAway" } : { kind: "floor", x, y },
        ]),
      ),
    ),
    bins: Object.fromEntries(
      Object.entries(world.rooms).flatMap(([name, { bin }]) =>
        bin ? [[name, bin.startsWith]] : [],
      ),
    ),
    cans: Object.fromEntries(
      Object.entries(world.rooms).flatMap(([name, { can }]) =>
        can ? [[name, 0]] : [],
      ),
    ),
    dumpsters: Object.fromEntries(
      Object.entries(world.rooms).flatMap(([name, { dumpster }]) =>
        dumpster ? [[name, 0]] : [],
      ),
    ),
    bags: {},
    towels: {},
    cups: {},
    trays: {},
    linen: {},
    luggage: {},
    cart: cartAtHome(world, CONFIG),
    laundry: firstLaundry(CONFIG),
    fire: { fed: CONFIG.startMinute, work: 0 },
    power: null,
    stormIn: null,
    webs: {},
    boards: {},
    keys: Object.fromEntries(
      Object.keys(world.guestRooms).map((room) => [room, "rack"]),
    ),
    doors: untouchedDoors(world),
    mud: [],
    guests: [],
    arrivals: { day: -1, came: 0, due: [] },
    closedRooms: Object.entries(world.guestRooms).flatMap(
      ([room, { isBoardedUp }]) => (isBoardedUp ? [room] : []),
    ),
    reopensOn: {},
    innOwns: [],
    kitchen: null,
    extras: NO_EXTRAS,
    // Any other seed will do, so that it doesn't draw what the game does.
    phone: { random: seedRandom(~seed), day: -1, calls: [] },
    // And others for these
    bookings: { random: seedRandom(~seed - 3), day: -1 },
    maid: { random: seedRandom(~seed - 1), day: -1 },
    // And another for what goes wrong
    troubles: { random: seedRandom(~seed - 2), day: -1, due: [], seen: [] },
    leaks: {},
    buckets: {},
    payments: [],
    takenBefore: 0,
    spent: { shop: 0, wages: 0 },
  }
}
