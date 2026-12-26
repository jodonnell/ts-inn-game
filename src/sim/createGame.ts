import { cartAtHome } from "./cart"
import { arrivalsFor } from "./arrivals"
import { CONFIG, type Config } from "./config"
import { NO_EXTRAS } from "./extras"
import { openingOf } from "./opening"
import { seedRandom } from "./random"
import type { KeyHolder, Laundry, GameState } from "./state"
import { strewSome } from "./strewing"
import type { World } from "./world"

/*
 * The state that a game starts in.
 */

export type GameOptions = Readonly<{
  seed: number
  /** The id of each player. */
  players: readonly string[]
  /** It starts with the opening scene, and not at once with play. */
  scene?: boolean
}>

/** The laundry as a game starts: some spare linen, and nothing in the machines. */
export const firstLaundry = ({ linen: { spares } }: Config): Laundry => ({
  ...{ sheets: spares, towels: spares, lent: {} },
  ...{ washer: null, dryer: null },
})

/**
 * A new game, with a guest waiting, and their mud on the floor. Each player has
 * a place of their own to start at, unless there are more players than places.
 */
export const createGame = (
  world: World,
  { seed, players, scene = false }: GameOptions,
): GameState => {
  const { playerStarts } = world
  if (new Set(players).size < players.length) {
    throw new Error(`Two players have the same id: ${players.join(", ")}`)
  }
  const { guests, mud, random } = openingOf(world, seedRandom(seed))
  /** The first of those who have a room has its key. */
  const holderOf = (room: string): KeyHolder => {
    const guest = guests.find((each) => each.room === room)
    return guest ? { kind: "guest", id: guest.id } : "rack"
  }
  const game: GameState = {
    step: 0,
    playFrom: scene ? null : 0,
    random,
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
    goose: "notYet",
    grudge: null,
    gooseReturns: null,
    bat: null,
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
    keepsakes: {},
    linen: {},
    luggage: {},
    cart: cartAtHome(world, CONFIG),
    numbers: {},
    wrongNumbers: {},
    laundry: firstLaundry(CONFIG),
    fire: { fed: CONFIG.startMinute, work: 0 },
    power: null,
    smoke: null,
    stormIn: null,
    wind: null,
    visit: null,
    inspector: null,
    shoe: null,
    webs: {},
    boards: {},
    junk: {},
    keys: Object.fromEntries(
      Object.keys(world.guestRooms).map((room) => [room, holderOf(room)]),
    ),
    wrongHook: null,
    doors: Object.fromEntries(
      Object.values(world.rooms).flatMap((room) =>
        room.doors.map(({ id }) => [id, false]),
      ),
    ),
    mud,
    guests,
    arrivals: arrivalsFor(world, seed),
    closedRooms: [],
    stormHit: {},
    reopensOn: {},
    innOwns: [],
    kitchen: null,
    extras: NO_EXTRAS,
    // Any other seed will do, so that it doesn't draw what the game does.
    phone: { random: seedRandom(~seed), day: -1, calls: [] },
    // And others for these
    bookings: { random: seedRandom(~seed - 2), day: -1 },
    maid: { random: seedRandom(~seed - 1), day: -1 },
    // And another for what goes wrong
    troubles: { random: seedRandom(~seed - 2), day: -1, due: [], seen: [] },
    clocks: null,
    bell: null,
    inspections: [],
    lockedIn: null,
    oldKeys: {},
    ...{ feud: null, feudWaits: null, bus: null, nap: null },
    ...{ party: null, partyWaits: null, wedding: null },
    ring: null,
    foam: null,
    leaks: {},
    buckets: {},
    brokenBed: null,
    payments: [],
    takenBefore: 0,
    tips: 0,
    spent: { mortgage: 0, shop: 0, wages: 0 },
    paidUp: -1,
  }
  // Drawn by themselves too, for the rest of the game to be the same without them
  const strewn = Object.entries(world.rooms).reduce(
    (state, [room, { strewn = 0 }]) =>
      strewSome(world, state, room, strewn, CONFIG),
    { ...game, random: seedRandom(seed + 1) },
  )
  return { ...game, litter: strewn.litter }
}
