import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import type { GameState } from "@/src/sim/state"
import { isToken } from "@/src/sim/token"
import { placedByRoom, placedInInn } from "./byRoom"

/**
 * Makes the state in a save of one version into one of the next. Nothing has
 * checked it yet, so anything can be wrong with it.
 */
export type Upgrade = (state: Readonly<Record<string, unknown>>) => unknown

/**
 * For docs/first-guest-plan.md. All its items go out at once, so until then they
 * each add to this one, and not another.
 *
 * Room 2 had a leak, which is no more. It was always made up, and nothing lay on
 * its floor. So it stays, or a guest on the way there would be unhappy with what
 * wasn't there when they got the key. And whoever came back to complain had
 * nothing to complain of but the leak, so they go to the room again and stay,
 * as if they never had.
 *
 * A guest who has settled in by then, or left, did so by the old rules. So no
 * report comes on that, and least of all long after. In a game that is still going
 * it does.
 *
 * In the opening scene nobody has a key yet, and a text says that Room 2 isn't
 * made up. So there it is as in a new game.
 */
const withFirstGuestAnew: Upgrade = ({
  fixtures,
  guests,
  players,
  ...state
}) => {
  const { "leak-1": _, ...beds } = fixtures as Record<string, unknown>
  void _
  const isInScene = state.playFrom === null
  const before = guests as readonly Readonly<{ plan: unknown; room: unknown }>[]
  return {
    ...state,
    fixtures: isInScene ? { ...beds, "bed-2": { done: false, work: 0 } } : beds,
    guests: before.map((guest) => ({
      ...guest,
      plan:
        guest.plan === "return" || guest.plan === "complain"
          ? "walk"
          : guest.plan,
      asked: false,
      wrong: null,
      // Nobody counted, so no wait until now is held against anyone.
      waited: guest.room === null ? null : 0,
    })),
    // Someone talking to them would keep them there, to hear of the leak.
    players: (
      players as readonly Readonly<{ talk?: Readonly<{ line: unknown }> }>[]
    ).map(({ talk, ...player }) =>
      talk && talk.line !== "complaint" ? { ...player, talk } : player,
    ),
    report: before.every(({ plan }) => plan === "stay") ? null : 0,
    // Written out, as the inn may have other things by the time this is read.
    litter: {
      ...{ "towels-1": isInScene, "pillow-1": isInScene },
      ...{ "bottle-1": isInScene, "tray-1": isInScene },
    },
  }
}

/**
 * For docs/one-map-plan.md: the inn became one map. Each room was a map of its
 * own, with places from its top left corner. Now that corner is at these units
 * in the inn, written out as the rooms may move again.
 */
const CORNERS: Readonly<Record<string, Readonly<{ x: number; y: number }>>> = {
  "room-1": { x: 0, y: 0 },
  "room-2": { x: 54400, y: 0 },
  hallway: { x: 0, y: 32000 },
  lobby: { x: 108800, y: 28800 },
  "manager-room": { x: 108800, y: 9600 },
}

type OldPlace = Readonly<{ map: string; x: number; y: number }>

/** Everyone and all mud where they were, in the one inn. */
const intoOneInn: Upgrade = ({ players, guests, mud, ...state }) => {
  const moved = <T extends OldPlace>({ map, ...rest }: T) => {
    const corner = CORNERS[map]
    return { ...rest, x: corner.x + rest.x, y: corner.y + rest.y }
  }
  type Placed = Readonly<{ place: OldPlace }>
  const withPlace = <T extends Placed>(each: T) => ({
    ...each,
    place: moved(each.place),
  })
  return {
    ...state,
    players: (players as readonly Placed[]).map(withPlace),
    guests: (guests as readonly Placed[]).map(withPlace),
    mud: (mud as readonly OldPlace[]).map(moved),
  }
}

/**
 * For docs/one-map-plan.md, item 4: doors open and close, and nobody goes
 * through one at once any more. Every door is closed, and as nobody can be in a
 * doorway, nobody is shut in one. The doors are written out, as the inn may have
 * others by the time this is read.
 */
const withDoorsClosed: Upgrade = (state) => ({
  ...state,
  doors: {
    "hallway/room-1": false,
    "hallway/room-2": false,
    "hallway/lobby": false,
    "lobby/manager-room": false,
  },
})

type Rect4 = Readonly<{ x: number; y: number; width: number; height: number }>

/**
 * For docs/sturdy-tests-plan.md, item 1: a save keeps places by room, so that a
 * game goes on in the same spot of the same room once rooms have moved. Before,
 * places were in the inn, as it was at version 4. These are its rooms then, in
 * their order, in units: each room, the floors that people stand on in it, and
 * its half of each doorway. Written out, as the rooms will move again.
 */
const ROOMS_4: Readonly<
  Record<
    string,
    Readonly<{
      room: Rect4
      floors: readonly Rect4[]
      doorways: readonly Rect4[]
    }>
  >
> = {
  lobby: {
    room: { x: 108800, y: 28800, width: 51200, height: 48000 },
    floors: [{ x: 112000, y: 41600, width: 44800, height: 32000 }],
    doorways: [
      { x: 115200, y: 40000, width: 6400, height: 1600 },
      { x: 110400, y: 57600, width: 1600, height: 6400 },
    ],
  },
  hallway: {
    room: { x: 0, y: 32000, width: 112000, height: 35200 },
    floors: [{ x: 3200, y: 51200, width: 105600, height: 12800 }],
    doorways: [
      { x: 25600, y: 49600, width: 6400, height: 1600 },
      { x: 80000, y: 49600, width: 6400, height: 1600 },
      { x: 108800, y: 57600, width: 1600, height: 6400 },
    ],
  },
  "room-1": {
    room: { x: 0, y: 0, width: 57600, height: 51200 },
    floors: [
      { x: 19200, y: 22400, width: 35200, height: 25600 },
      { x: 3200, y: 25600, width: 12800, height: 12800 },
      { x: 16000, y: 32000, width: 3200, height: 3200 },
    ],
    doorways: [{ x: 25600, y: 48000, width: 6400, height: 1600 }],
  },
  "room-2": {
    room: { x: 54400, y: 0, width: 57600, height: 51200 },
    floors: [
      { x: 73600, y: 22400, width: 35200, height: 25600 },
      { x: 57600, y: 25600, width: 12800, height: 12800 },
      { x: 70400, y: 32000, width: 3200, height: 3200 },
    ],
    doorways: [{ x: 80000, y: 48000, width: 6400, height: 1600 }],
  },
  "manager-room": {
    room: { x: 108800, y: 9600, width: 32000, height: 32000 },
    floors: [{ x: 112000, y: 22400, width: 25600, height: 16000 }],
    doorways: [{ x: 115200, y: 38400, width: 6400, height: 1600 }],
  },
}

type Spot = Readonly<{ x: number; y: number }>

const isOn4 = ({ x, y }: Spot, rect: Rect4) =>
  x >= rect.x &&
  x < rect.x + rect.width &&
  y >= rect.y &&
  y < rect.y + rect.height

/**
 * The room a place was in at version 4, by the rules of then: the one whose
 * floor it is on, or whose half of a doorway, or else the one it is inside of.
 */
const roomAt4 = (spot: Spot): string => {
  const all = Object.entries(ROOMS_4)
  const found =
    all.find(([, { floors }]) => floors.some((floor) => isOn4(spot, floor))) ??
    all.find(([, { doorways }]) =>
      doorways.some((half) => isOn4(spot, half)),
    ) ??
    all.find(([, { room }]) => isOn4(spot, room))
  if (!found) throw new Error(`Place ${spot.x}, ${spot.y} is in no room`)
  return found[0]
}

/** A place in the inn of version 4 by its room, which is the one `at` is in. */
const byRoom4 = <T extends Spot>(place: T, at: Spot = place) => {
  if (!Number.isInteger(place.x) || !Number.isInteger(place.y)) {
    throw new Error(`No place: ${place.x}, ${place.y}`)
  }
  const room = roomAt4(at)
  const corner = ROOMS_4[room].room
  return { ...place, room, x: place.x - corner.x, y: place.y - corner.y }
}

/** Everybody, and all mud, by the room they were in. */
const intoRooms: Upgrade = ({ players, guests, mud, ...state }) => {
  type Placed = Readonly<{ place: Spot }>
  const withPlace = <T extends Placed>(each: T) => ({
    ...each,
    place: byRoom4(each.place),
  })
  type Patch = Spot & Readonly<{ width: number; height: number }>
  return {
    ...state,
    players: (players as readonly Placed[]).map(withPlace),
    guests: (guests as readonly Placed[]).map(withPlace),
    // Mud was in the room its middle was in.
    mud: (mud as readonly Patch[]).map((each) =>
      byRoom4(each, {
        x: each.x + each.width / 2,
        y: each.y + each.height / 2,
      }),
    ),
  }
}

/**
 * From version 1 to 2, from 2 to 3, and so on. None may ever go, and one that
 * has been out may not change, or somebody's game is lost.
 */
const UPGRADES: readonly Upgrade[] = [
  withFirstGuestAnew,
  intoOneInn,
  withDoorsClosed,
  intoRooms,
]

const versionAfter = (upgrades: readonly Upgrade[]) => upgrades.length + 1

/**
 * Which version of saves this game writes. Only another upgrade raises it. It
 * is apart from VERSION in src/net/hello.ts, which rises with any change of the
 * rules: saves go on through most of those.
 */
export const SAVE_VERSION = versionAfter(UPGRADES)

/**
 * In characters. A game takes about a thousand, and a patch of mud a hundred
 * more. So no game gets to it, but a text to choke on does.
 */
export const LONGEST_SAVE = 2 ** 20

/** Why a save can't be loaded. */
export type SaveProblem =
  /** It is longer than any save. */
  | "tooLong"
  /** It is something else, or a save that was cut off: that is no JSON. */
  | "notASave"
  /** A newer version of the game wrote it. */
  | "newer"
  /** The game in it is incomplete, or no game that this inn could have. */
  | "damaged"

export type ReadSave =
  | Readonly<{ ok: true; state: GameState; game?: string }>
  | Readonly<{ ok: false; problem: SaveProblem }>

type Saved = Readonly<{ version: unknown; state: unknown; game: unknown }>

/** What a save can say besides the state. */
type About = Readonly<{
  /** An id of the window that saves it, so that no two write the same. */
  window?: string
  /** An id of the game from its start, the same in each player's copy. */
  game?: string
}>

/** A saved game as text. */
export const writeSave = (state: GameState, about: About = {}): string =>
  JSON.stringify({
    version: SAVE_VERSION,
    state: placedByRoom(innWorld, state),
    ...about,
  })

/** What JSON text holds, or undefined if it isn't any. */
const parse = (text: unknown): unknown => {
  if (typeof text !== "string") return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

const isVersion = (version: unknown): version is number =>
  Number.isInteger(version) && Number(version) >= 1

/** How far from where they were someone is looked for room to stand. */
const MOST_MOVED = 3 * CONFIG.unitsPerTile

/**
 * The nearest spot in the same room where someone can stand, as near as can be
 * to where they were. The inn may have changed since, and something stand there.
 */
const freeSpotNear = (world: World, place: Place): Place => {
  const room = world.rooms[roomAt(world, place)]
  const isFree = (spot: Place) =>
    findRoom(world, spot) === roomAt(world, place) &&
    !isStuck(spot, room, CONFIG)
  if (isFree(place)) return place
  const step = CONFIG.unitsPerTile / 8
  for (let ring = 1; ring * step <= MOST_MOVED; ring += 1) {
    const spots: Place[] = []
    for (let i = -ring; i <= ring; i += 1) {
      spots.push(
        ...[
          { x: place.x + i * step, y: place.y - ring * step },
          { x: place.x + i * step, y: place.y + ring * step },
          { x: place.x - ring * step, y: place.y + i * step },
          { x: place.x + ring * step, y: place.y + i * step },
        ],
      )
    }
    const distance = ({ x, y }: Place) => Math.hypot(x - place.x, y - place.y)
    const free = spots.filter(isFree).sort((a, b) => distance(a) - distance(b))
    if (free.length > 0) return free[0]
  }
  return place
}

/** Everyone where they can stand. */
const withNobodyStuck = (world: World, state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: freeSpotNear(world, player.place),
  })),
  guests: state.guests.map((guest) => ({
    ...guest,
    place: freeSpotNear(world, guest.place),
  })),
})

/** The state after these upgrades, or null if one of them can't read it. */
const upgrade = (state: unknown, upgrades: readonly Upgrade[]): unknown => {
  try {
    return upgrades.reduce(
      (before, next) => next(before as Parameters<Upgrade>[0]),
      state,
    )
  } catch {
    return null
  }
}

/** What a save is read with, if not this game's own. */
type Reading = Readonly<{
  upgrades?: readonly Upgrade[]
  /** The inn it is read into. */
  world?: World
}>

/**
 * Reads a saved game. The text can be anything: this never throws. Tests pass
 * their own upgrades, or another inn.
 */
export const readSave = (
  text: unknown,
  { upgrades = UPGRADES, world = innWorld }: Reading = {},
): ReadSave => {
  if (typeof text === "string" && text.length > LONGEST_SAVE) {
    return { ok: false, problem: "tooLong" }
  }
  const saved = parse(text) as Partial<Saved> | null | undefined
  const version = saved?.version
  if (!isVersion(version)) return { ok: false, problem: "notASave" }
  if (version > versionAfter(upgrades)) return { ok: false, problem: "newer" }
  const upgraded = upgrade(saved?.state, [
    ...upgrades.slice(version - 1),
    placedInInn(world),
  ])
  const read = stateOf(upgraded, world)
  if (!read) return { ok: false, problem: "damaged" }
  const state = withNobodyStuck(world, read)
  // No friend could join a game with any other id, so it is better without.
  const game = saved?.game
  return { ok: true, state, ...(isToken(game) && { game }) }
}
