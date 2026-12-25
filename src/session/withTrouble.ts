import { stepsIn, timeOf, todayOf } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import { createGame, type GameState, type Troubles } from "@/src/sim/state"

/*
 * Starts a game with something going wrong that comes by chance, to try it out: with
 * `?trouble=goose` in a development build. The rules know nothing of it.
 */

type Trouble = Omit<Troubles, "random" | "day">

/** What each has drawn for the day, given what time it is. */
const TROUBLES: Readonly<Record<string, (now: number) => Trouble>> = {
  goose: (now) => ({ goose: { from: Math.floor(now) } }),
}

/** The time at which it starts, in minutes after midnight. */
// Shortly before the first new guests come in
const STARTS = 10 * 60

type Options = Readonly<{
  seed: number
  players: readonly string[]
  /** A saved game to go on with, if it has got to the later days. */
  from?: GameState
}>

/** The morning of the first later day, in an inn that nobody stays in. */
const laterDay = ({ seed, players }: Options): GameState => {
  const game = createGame(innWorld, { seed, players })
  const { troubles, startMinute } = CONFIG
  const minutes = troubles.fromDay * 24 * 60 + STARTS - startMinute
  return {
    ...{ ...game, step: stepsIn(minutes, CONFIG), guests: [], mud: [] },
    keys: Object.fromEntries(
      Object.keys(game.keys).map((room) => [room, "rack"]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    goose: "gone",
    // It remembers the first of them.
    grudge: { kind: "player", id: players[0] },
  }
}

/** The state to start in, or none if there is no such trouble. */
export const withTrouble = (
  name: string,
  options: Options,
): GameState | undefined => {
  if (!Object.hasOwn(TROUBLES, name)) return undefined
  const { from } = options
  const isLater =
    from !== undefined &&
    from.playFrom !== null &&
    todayOf(from, CONFIG) >= CONFIG.troubles.fromDay
  const state = isLater ? from : laterDay(options)
  const drawn = TROUBLES[name](timeOf(state, CONFIG))
  const day = todayOf(state, CONFIG)
  const { random } = state.troubles
  return { ...state, troubles: { random, day, ...drawn } }
}
