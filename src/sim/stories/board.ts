import { todayOf } from "../clock"
import type { Config } from "../config"
import { nearestInReach } from "../reach"
import { withChanged } from "../shared"
import type { GameState, Player } from "../state"
import { middleOf, type Place, type Rect, type World } from "../world"
import { beatOf } from "./deeds"
import type { StoryLineId } from "./lines"

/*
 * The board behind the front desk, on which hangs what the stories have left, for good. All of
 * it follows from what was done in them. A player there can read it: a line at a time, as if
 * the board said it.
 */

/** Who says what is on it, in place of a guest. */
export const BOARD = "board"

/** What hangs there, and what one reads on it. */
export type Pin = Readonly<{
  kind: "comb"
  line: StoryLineId
}>

/** A pin, and the day from which on it hangs there. */
type Dated = Readonly<{ pin: Pin; from: number }>

/** The comb that Lyle has left, once Sally has said that it isn't hers. */
const fromLyle = (state: GameState): readonly Dated[] => {
  const past = beatOf(state, "sally-5-leaves")
  if (!past?.over) return []
  return [{ pin: { kind: "comb", line: "combOnBoard" }, from: past.day + 1 }]
}

/** All that hangs on it on this day, oldest first. */
export const pinnedIn = (state: GameState, config: Config): readonly Pin[] => {
  const today = todayOf(state, config)
  return fromLyle(state)
    .filter(({ from }) => from <= today)
    .toSorted((one, other) => one.from - other.from)
    .map(({ pin }) => pin)
}

/**
 * Where it hangs, on the wall to the left of who stands behind the counter.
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
