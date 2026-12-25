import { CONFIG, type Config } from "@/src/sim/config"
import { isChore, jobsIn, type Job } from "@/src/sim/jobs"
import { isClosed } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"
import type { GameState, Handyman } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { DAY, HOUR, minutesOf } from "./saturday"
import { emptyInn } from "./sallysDay"

/*
 * Days on which Lyle is hired, in an inn as run down as it is at first.
 */

/** A day for which he can be hired, and could have been the day before. */
export const LYLES_DAY = CONFIG.maid.firstDay + 2

/** He comes every day, and in time: for tests of what he does then. */
export const RELIABLE: Config = {
  ...CONFIG,
  handyman: { ...CONFIG.handyman, latePercent: 0, absentPercent: 0 },
}

/** The day before he gets up, with nobody staying at the inn, but for what is changed. */
export const morning = (
  change: Partial<GameState> = {},
  seed = 1,
): GameState => ({
  ...emptyInn(LYLES_DAY, 5 * HOUR, seed),
  handyman: { hired: [LYLES_DAY], random: seed, day: LYLES_DAY - 1 },
  ...change,
})

/** The minute of that day. */
export const minuteOf = (state: GameState) => minutesOf(state) - LYLES_DAY * DAY

/** Every state from one until so many minutes of that day. */
export const playDay = (
  start: GameState,
  until = 19 * HOUR,
  config: Config = RELIABLE,
) => {
  const states = [start]
  while (minuteOf(states.at(-1)!) < until)
    states.push(tick(world, states.at(-1)!, {}, config))
  return states
}

export const isLyleHere = ({ handyman }: GameState) =>
  handyman?.here !== undefined
export const lyleIn = ({
  handyman,
}: GameState): NonNullable<Handyman["here"]> => handyman!.here!

/** The cobwebs and broken boards that are left in these rooms, or in all that are open. */
export const choresOf = (
  state: GameState,
  rooms: readonly string[] = Object.keys(world.rooms).filter(
    (room) => !isClosed(world, state, room),
  ),
): readonly Job[] =>
  rooms.flatMap((room) => jobsIn(world, state, room, CONFIG).filter(isChore))
