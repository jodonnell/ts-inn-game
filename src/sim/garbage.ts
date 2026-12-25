import { MINUTES_PER_DAY, timeOf, todayOf, weekdayOf } from "./clock"
import type { Config } from "./config"
import { heldOf, isHeldBy, without } from "./loose"
import { nearestSays } from "./mouseOut"
import type { GameState } from "./state"
import { middleOf, type World } from "./world"

/*
 * The big bin in the street. From the later days on it fills up with every bag that is
 * thrown in, and the first days, which have a story of their own, know nothing of that.
 * Only the garbage truck empties it, on some mornings of the week. It takes what is in the
 * bin by then, and what isn't waits for the next one. Nobody sees it: it is only heard.
 */

/** Whether what is thrown in the big bin stays in it, on the day of a state. */
export const isFillingUp = (
  when: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean => todayOf(when, config) >= config.garbage.fromDay

/** When the truck comes on a day, or undefined if it doesn't. */
export const truckOn = (
  day: number,
  { garbage: { fromDay, comesOn, comesAt } }: Config,
): number | undefined =>
  day >= fromDay && comesOn.includes(weekdayOf(day))
    ? day * MINUTES_PER_DAY + comesAt
    : undefined

/** Whether the truck is still to come on the day of a state. */
export const isTruckToCome = (
  when: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean => {
  const truckAt = truckOn(todayOf(when, config), config)
  return truckAt !== undefined && timeOf(when, config) < truckAt
}

/** The players, of whom the nearest to the big bin with a bag still in hand calls out. */
const callAfterTruck = (
  world: World,
  { step, players, bags }: Pick<GameState, "step" | "players" | "bags">,
): GameState["players"] => {
  const late = players.filter(({ id }) => heldOf(bags, id) !== undefined)
  const [bin] = Object.values(world.rooms).flatMap(
    ({ dumpster }) => dumpster ?? [],
  )
  if (late.length === 0 || !bin) return players
  const said = nearestSays(late, middleOf(bin), "waitOneMore", step)
  return players.map(
    (player) => said.find(({ id }) => id === player.id) ?? player,
  )
}

/** The state as the truck has just been. */
const emptyBigBins = (world: World, state: GameState): GameState => ({
  ...state,
  players: callAfterTruck(world, state),
  dumpsters: Object.fromEntries(
    Object.keys(state.dumpsters).map((room) => [room, 0]),
  ),
})

/** The state at the end of a step, in which the truck may come. */
export const stepTruck = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { step, playFrom } = state
  const isToCome = (step: number) => isTruckToCome({ step, playFrom }, config)
  return isToCome(step - 1) && !isToCome(step)
    ? emptyBigBins(world, state)
    : state
}

type Bins = Pick<GameState, "bags" | "dumpsters">

/**
 * The bags and the big bins after a player throws one in that of a room, if they still
 * carry it. So a bag is thrown away only once. What of a big one doesn't fit stays in
 * their hands, and all of it does if somebody has just filled the bin.
 */
export const dumpBag = (
  { bags, dumpsters }: Bins,
  id: string,
  room: string,
  playerId: string,
  fillsUp: boolean,
  { garbage }: Config,
): Bins => {
  if (!Object.hasOwn(bags, id) || !isHeldBy(bags[id], playerId))
    return { bags, dumpsters }
  if (!fillsUp) return { bags: without(bags, id), dumpsters }
  const { count = 1, ...bag } = bags[id]
  const fits = Math.min(count, garbage.binHolds - dumpsters[room])
  if (fits <= 0) return { bags, dumpsters }
  const left = count - fits
  const kept = { ...bag, ...(left > 1 && { count: left }) }
  return {
    bags: left > 0 ? { ...bags, [id]: kept } : without(bags, id),
    dumpsters: { ...dumpsters, [room]: dumpsters[room] + fits },
  }
}
