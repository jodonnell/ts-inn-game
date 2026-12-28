import { stateOf as innOf } from "@/src/sim/check"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { isToken } from "@/src/shared/sim/token"

/**
 * Which version of saves this game writes. Raise it when they are made in another way. A save of
 * another version is refused. Whatever else no longer fits is so by the check of the state.
 */
export const SAVE_VERSION = 99

/**
 * In characters. A game takes some 2000 for each room of the inn when it is full, so one with
 * 1000 rooms has half of this. No game gets to it, but a text to choke on does.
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

/**
 * A saved game as text. The state is in it just as it is, so nobody who adds to that has
 * anything to do here.
 */
export const writeSave = (state: GameState, about: About = {}): string =>
  JSON.stringify({
    version: SAVE_VERSION,
    state,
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

/**
 * Gives the state in this data, or null if any of it is wrong: of the inn by itself, or of a
 * game that has more in it, for which it is that of its rules.
 */
export type StateOf = (data: unknown) => GameState | null
const ofInn: StateOf = (data) => innOf(data, innWorld)

/** Reads a saved game. The text can be anything: this never throws. */
export const readSave = (text: unknown, stateOf = ofInn): ReadSave => {
  if (typeof text === "string" && text.length > LONGEST_SAVE) {
    return { ok: false, problem: "tooLong" }
  }
  const saved = parse(text) as Partial<Saved> | null | undefined
  const version = saved?.version
  if (!isVersion(version)) return { ok: false, problem: "notASave" }
  if (version > SAVE_VERSION) return { ok: false, problem: "newer" }
  if (version < SAVE_VERSION) return { ok: false, problem: "older" }
  const read = stateOf(saved?.state)
  if (!read) return { ok: false, problem: "damaged" }
  // No friend could join a game with any other id, so it is better without.
  const game = saved?.game
  return { ok: true, state: read, ...(isToken(game) && { game }) }
}
