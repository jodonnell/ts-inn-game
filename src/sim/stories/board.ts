import { todayOf } from "../clock"
import type { Config } from "../config"
import { nearestInReach } from "../reach"
import { withChanged } from "../shared"
import type { GameState, Player } from "../state"
import { middleOf, type Place, type Rect, type World } from "../world"
import { affairOverOn } from "./affairRegulars"
import { beatOf, hasDone } from "./deeds"
import { isRemembered } from "./dotSoFar"
import type { StoryLineId } from "./lines"
import type { BeatId } from "./memory"

/*
 * The board behind the front desk, on which hangs what the stories have left, for good. All of
 * it follows from what was done in them. A player there can read it: a line at a time, as if
 * the board said it.
 */

/** Who says what is on it, in place of a guest. */
export const BOARD = "board"

/** What hangs there, and what one reads on it. */
export type Pin = Readonly<{
  kind: "postcard" | "photo" | "comb" | "taxi"
  line: StoryLineId
}>

/** The postcards of the Pells, by how it came out: from her, or from him. */
const cardsOf = (state: GameState): readonly StoryLineId[] => {
  if (hasDone(state, "affair-5-secret", "lied"))
    return ["cardFromGreen", "cardOfGlass"]
  if (hasDone(state, "affair-5-secret", "hinted"))
    return ["cardFromHelenQuiet", "cardFromGordonAlone"]
  if (hasDone(state, "affair-3", "collided"))
    return ["cardFromBoth", "cardOfBed"]
  return ["cardFromHelen", "cardOfLake", "cardFromGordonAlone"]
}

/** A pin, and the day from which on it hangs there. */
type Dated = Readonly<{ pin: Pin; from: number }>

const fromPells = (state: GameState, config: Config): readonly Dated[] => {
  const { first, every } = config.stories.board.postcards
  const over = affairOverOn(state)
  if (over === undefined) return []
  return cardsOf(state).map((line, i) => ({
    ...{ pin: { kind: "postcard", line }, from: over + first + i * every },
  }))
}

/** What the Ostranders send, by how it came out for them. */
const fromOstranders = (state: GameState, config: Config): readonly Dated[] => {
  const last = OSTRANDERS_END.map(({ beat, line }) => ({
    ...{ line, past: beatOf(state, beat) },
  })).find(({ past }) => past?.over)
  if (!last?.past) return []
  const { day, did } = last.past
  const from = day + config.stories.board.postcards.first
  const pin: Pin = did.includes("wed")
    ? { kind: "photo", line: "photoOfTwo" }
    : { kind: "postcard", line: last.line }
  return [{ pin, from }]
}
const OSTRANDERS_END = [
  { beat: "ostranders-4-marry", line: "cardFromTownHall" },
  { beat: "ostranders-4-friends", line: "cardOfTwoTables" },
  { beat: "ostranders-4-strangers", line: "cardOfOtherCarla" },
] as const satisfies readonly Readonly<{ beat: BeatId; line: StoryLineId }>[]

/** What Ida Thripp sends, if she had the money to go there. */
const fromIda = (state: GameState, config: Config): readonly Dated[] => {
  const { ida } = state.stories ?? {}
  if (ida?.on === undefined || ida.lacks === "money") return []
  const { first, every } = config.stories.board.postcards
  const from = ida.on + 1 + first
  return (["cardFromSea", "cardFromFurther"] as const).map((line, i) => ({
    ...{ pin: { kind: "postcard", line }, from: from + i * every },
  }))
}

/** The sign of the taxi, once Dot Marsh doesn't drive it any more. */
const fromDot = (state: GameState): readonly Dated[] => {
  const last = beatOf(state, "dot-4")
  return last && isRemembered(state)
    ? [{ pin: { kind: "taxi", line: "taxiSign" }, from: last.day + 1 }]
    : []
}

/** The comb that Lyle has left, once Sally has said that it isn't hers. */
const fromLyle = (state: GameState): readonly Dated[] => {
  const past = beatOf(state, "sally-5-leaves")
  if (!past?.over) return []
  return [{ pin: { kind: "comb", line: "combOnBoard" }, from: past.day + 1 }]
}

/** All that hangs on it on this day, oldest first. */
export const pinnedIn = (state: GameState, config: Config): readonly Pin[] => {
  const today = todayOf(state, config)
  return [
    ...fromPells(state, config),
    ...fromOstranders(state, config),
    ...fromLyle(state),
    ...fromDot(state),
    ...fromIda(state, config),
  ]
    .filter(({ from }) => from <= today)
    .toSorted((one, other) => one.from - other.from)
    .map(({ pin }) => pin)
}

/**
 * Where it hangs, on the wall to the left of who stands behind the counter: beside the
 * certificate of the inspector, see certificate.ts in src/render.
 */
export const boardIn = ({ counter }: World): Rect | undefined => {
  if (!counter) return undefined
  const { x, y, height } = counter.behind
  const from = Math.round((3 * height) / 4)
  return { x, y: y + from, width: 2, height: 2 * Math.round(height / 5) }
}

/** What a tap does there, if there is anything to read. */
export type BoardTap = Readonly<{ kind: "readBoard" }>

export const boardTapOf = (
  world: World,
  state: GameState,
  place: Place,
  config: Config,
): BoardTap | null => {
  const board = boardIn(world)
  if (!board || !state.stories || pinnedIn(state, config).length === 0)
    return null
  const near = nearestInReach(place, [{ ...board, id: BOARD }], config)
  return near ? { kind: "readBoard" } : null
}

/** The state in which a player reads something there, unless somebody else does. */
export const readBoard = <T extends Pick<GameState, "players">>(
  state: GameState,
  current: T,
  { id: playerId }: Player,
  since: number,
  config: Config,
): T => {
  const pins = pinnedIn(state, config)
  const isRead = current.players.some(({ talk }) => talk?.guest === BOARD)
  if (pins.length === 0 || isRead) return current
  // The newest first on most days, and any of them for who looks again
  const { line } = pins[pins.length - 1 - (state.step % pins.length)]
  const talk = { guest: BOARD, line, since }
  return {
    ...current,
    players: withChanged(current.players, playerId, (player) => ({
      ...player,
      talk,
    })),
  }
}

/** Where what is on it is read, for what is said to be over that. */
export const boardAt = (world: World): Place | undefined => {
  const board = boardIn(world)
  return board && middleOf(board)
}
