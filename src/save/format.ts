import { stateOf } from "@/src/sim/check"
import { innWorld } from "@/src/sim/rooms"
import type { World } from "@/src/sim/world"
import { worldOf } from "@/src/sim/wings"
import type { GameState } from "@/src/sim/state"
import { isToken } from "@/src/shared/sim/token"
import { placedByRoom, placedInInn } from "./byRoom"
import { withNewAnswers } from "./oldAnswers"

/**
 * Which version of saves this game writes. Raise it when a save of the one before
 * may not fit any more: such a save is refused as older, and not upgraded, as old
 * saves needn't open yet. It is apart from VERSION in src/shared/net/hello.ts, which
 * rises with any change of the rules: saves go on through most of those.
 */
export const SAVE_VERSION = 96

/**
 * In characters. A game takes some 800 for each room of the inn when it is full, so one with
 * 1000 rooms has a fifth of this. No game gets to it, but a text to choke on does.
 */
export const LONGEST_SAVE = 2 ** 22

/** Why a save can't be loaded. */
export type SaveProblem =
  /** It is longer than any save. */
  | "tooLong"
  /** It is something else, or a save that was cut off: that is no JSON. */
  | "notASave"
  /** A newer version of the game wrote it. */
  | "newer"
  /** An older version of the game wrote it, which this one can't open. */
  | "older"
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
    state: placedByRoom(worldOf(innWorld, state), state),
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

/** The state with everyone in the inn, or null if it can't be. */
const placedIn = (world: World, state: unknown): unknown => {
  try {
    const saved = state as Readonly<Record<string, unknown>>
    return placedInInn(worldOf(world, saved))(withNewAnswers(saved))
  } catch {
    return null
  }
}

const isVersion = (version: unknown): version is number =>
  Number.isInteger(version) && Number(version) >= 1

/** What a save is read with, if not this game's own. */
type Reading = Readonly<{
  /** The inn it is read into. */
  world?: World
}>

/**
 * Reads a saved game. The text can be anything: this never throws. Tests may
 * pass another inn.
 */
export const readSave = (
  text: unknown,
  { world = innWorld }: Reading = {},
): ReadSave => {
  if (typeof text === "string" && text.length > LONGEST_SAVE) {
    return { ok: false, problem: "tooLong" }
  }
  const saved = parse(text) as Partial<Saved> | null | undefined
  const version = saved?.version
  if (!isVersion(version)) return { ok: false, problem: "notASave" }
  if (version > SAVE_VERSION) return { ok: false, problem: "newer" }
  if (version < SAVE_VERSION) return { ok: false, problem: "older" }
  const read = stateOf(placedIn(world, saved?.state), world)
  if (!read) return { ok: false, problem: "damaged" }
  // No friend could join a game with any other id, so it is better without.
  const game = saved?.game
  return { ok: true, state: read, ...(isToken(game) && { game }) }
}
