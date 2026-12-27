import { CONFIG } from "@/src/sim/config"
import { withLinenUsed } from "@/src/sim/linen"
import { innWorld as world } from "@/src/sim/rooms"
import { type GameState } from "@/src/sim/state"
import { strewSome } from "@/src/sim/strewing"
import { tick } from "@/src/sim/tick"
import {
  ALL_REPAIRED,
  at,
  DAY,
  HOUR,
  minutesOf,
  NO_TROUBLE,
  NOBODY_COMES,
  QUIET_DAYS,
} from "./saturday"
import { allDone } from "./allDone"
import { deepFreeze } from "./frozen"
import { busyMorning } from "./busyMorning"

/*
 * Days on which Sally has the inn to herself, with some rooms to be made up.
 */

const { firstDay } = CONFIG.maid

/**
 * The inn with nobody staying in it, nothing to do and no room closed, at so many minutes of
 * a day, on which nothing goes wrong by chance.
 */
export const emptyInn = (day: number, minute: number, seed = 1): GameState => {
  const game = busyMorning(world, { seed, players: ["ann"] })
  const empty: GameState = {
    ...{ ...game, guests: [], mud: [], ...NOBODY_COMES, ...ALL_REPAIRED },
    troubles: { ...NO_TROUBLE.troubles, day },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fixtures: allDone(game.fixtures),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    bins: Object.fromEntries(Object.keys(game.bins).map((id) => [id, 0])),
  }
  return at(empty, day * DAY + minute)
}

/** Every state from one until so many minutes of the clock. */
export const playUntil = (start: GameState, minutes: number) => {
  const states = [start]
  while (minutesOf(states.at(-1)!) < minutes)
    states.push(tick(world, states.at(-1)!, {}, QUIET_DAYS))
  return states
}
type Mess = (state: GameState, rooms: readonly string[]) => GameState
/** The same with these rooms as guests leave them for good. */
export const withMess = (state: GameState, rooms: readonly string[]) =>
  rooms.reduce((dirty, room) => {
    const used = withLinenUsed(world, dirty, room)
    const { later } = CONFIG.makingUp.othersLeft
    const strewn = strewSome(world, used, room, later.from, CONFIG)
    return { ...strewn, bins: { ...strewn.bins, [room]: 1 } }
  }, state)

/** And with all on the floor that can lie there, and the bin full. */
export const withAllLying = (state: GameState, rooms: readonly string[]) =>
  rooms.reduce((dirty, room) => {
    const { bathroom } = world.guestRooms[room]
    const things = [room, bathroom!].flatMap((each) =>
      world.rooms[each].litter.map(
        ({ id, x, y }) => [id, { kind: "floor", x, y }] as const,
      ),
    )
    const litter = { ...dirty.litter, ...Object.fromEntries(things) }
    const bins = { ...dirty.bins, [room]: CONFIG.binHolds }
    return withLinenUsed(world, { ...dirty, litter, bins }, room)
  }, state)

const playDay = (rooms: readonly string[], seed: number, mess: Mess) => {
  const troubles = { ...NO_TROUBLE.troubles, day: firstDay }
  const inn = { ...emptyInn(firstDay, 9 * HOUR, seed), troubles }
  // The day after begins later.
  return playUntil(mess(inn, rooms), firstDay * DAY + 27 * HOUR)
}

const played = new Map<Mess, Map<string, readonly GameState[]>>()

/**
 * Every state of a day on which these rooms are to be made up, and nothing goes wrong. It
 * is played once for all tests of a file that look at it, so none of them can change it.
 */
export const dayWith = (
  rooms: readonly string[],
  seed = 1,
  mess: Mess = withMess,
): readonly GameState[] => {
  const days = played.get(mess) ?? new Map<string, readonly GameState[]>()
  played.set(mess, days)
  const key = JSON.stringify([seed, rooms])
  const day = days.get(key) ?? deepFreeze(playDay(rooms, seed, mess))
  days.set(key, day)
  return day
}
