import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { walkToGoal } from "./guests"
import { numberIn } from "./random"
import type { GameState, Maid } from "./state"
import type { Place, World } from "./world"

/*
 * Sally, the old maid whom the inn employs. She misses the first day. On every other
 * she comes in later than she should and leaves earlier, by times that are drawn for
 * each day, and is slow at everything. What she is paid is in money.ts.
 *
 * She has random numbers of her own, so that she changes nothing else that is drawn.
 */

type Here = NonNullable<Maid["here"]>

/** Sally with the times of a day that has begun, once for each. */
const planDay = (maid: Maid, now: number, config: Config): Maid => {
  const { firstDay, comes, goes } = config.maid
  const day = dayOf(now, config)
  if (day < firstDay || day <= maid.day) return maid
  const { shift: _, ...before } = maid
  void _
  const midnight = day * MINUTES_PER_DAY
  const from = numberIn(comes, before.random)
  const until = numberIn(goes, from.random)
  return {
    ...{ ...before, day, random: until.random },
    shift: { from: midnight + from.value, until: midnight + until.value },
  }
}

/** Sally once she is gone for the day. */
const gone = ({ here: _, shift: __, ...maid }: Maid): Maid => {
  void [_, __]
  return maid
}

const isAt = (one: Place, other: Place) =>
  one.x === other.x && one.y === other.y

/** The state after she has walked a step of the way to a place, through any doors. */
const walk = (
  world: World,
  state: GameState,
  here: Here,
  goal: Place,
  config: Config,
): GameState => {
  const pace = { ...config, guestSpeed: config.maid.speed }
  const { place, through, doors } = walkToGoal(world, state, here, goal, pace)
  const { through: _, ...rest } = here
  void _
  const walked = { ...rest, place, ...(through && { through }) }
  return { ...state, doors, maid: { ...state.maid, here: walked } }
}

/** The state after a step of Sally's, once everybody else has done theirs. */
export const stepMaid = (
  world: World,
  before: GameState,
  config: Config,
): GameState => {
  const { wayOut, smokingSpot } = world
  const now = minutesAt(playStepAt(before), config)
  const maid = planDay(before.maid, now, config)
  const state = maid === before.maid ? before : { ...before, maid }
  const { here, shift } = maid
  if (!shift || !wayOut || !smokingSpot) return state
  if (!here) {
    const comes = now >= shift.from && now < shift.until
    return comes
      ? { ...state, maid: { ...maid, here: { place: wayOut } } }
      : state
  }
  if (now >= shift.until)
    return isAt(here.place, wayOut)
      ? { ...state, maid: gone(maid) }
      : walk(world, state, here, wayOut, config)
  return isAt(here.place, smokingSpot)
    ? state
    : walk(world, state, here, smokingSpot, config)
}
