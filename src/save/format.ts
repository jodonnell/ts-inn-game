import { stateOf } from "@/src/sim/check"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { isStuck } from "@/src/sim/walking"
import { findRoom, roomAt, type Place } from "@/src/sim/world"
import type { GameState } from "@/src/sim/state"
import { isToken } from "@/src/sim/token"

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

/**
 * From version 1 to 2, from 2 to 3, and so on. None may ever go, and one that
 * has been out may not change, or somebody's game is lost.
 */
const UPGRADES: readonly Upgrade[] = [
  withFirstGuestAnew,
  intoOneInn,
  withDoorsClosed,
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
  JSON.stringify({ version: SAVE_VERSION, state, ...about })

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
const freeSpotNear = (place: Place): Place => {
  const room = innWorld.rooms[roomAt(innWorld, place)]
  const isFree = (spot: Place) =>
    findRoom(innWorld, spot) === roomAt(innWorld, place) &&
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
const withNobodyStuck = (state: GameState): GameState => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: freeSpotNear(player.place),
  })),
  guests: state.guests.map((guest) => ({
    ...guest,
    place: freeSpotNear(guest.place),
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

/**
 * Reads a saved game. The text can be anything: this never throws. Tests pass
 * their own upgrades.
 */
export const readSave = (
  text: unknown,
  upgrades: readonly Upgrade[] = UPGRADES,
): ReadSave => {
  if (typeof text === "string" && text.length > LONGEST_SAVE) {
    return { ok: false, problem: "tooLong" }
  }
  const saved = parse(text) as Partial<Saved> | null | undefined
  const version = saved?.version
  if (!isVersion(version)) return { ok: false, problem: "notASave" }
  if (version > versionAfter(upgrades)) return { ok: false, problem: "newer" }
  const upgraded = upgrade(saved?.state, upgrades.slice(version - 1))
  const read = stateOf(upgraded, innWorld)
  if (!read) return { ok: false, problem: "damaged" }
  const state = withNobodyStuck(read)
  // No friend could join a game with any other id, so it is better without.
  const game = saved?.game
  return { ok: true, state, ...(isToken(game) && { game }) }
}
