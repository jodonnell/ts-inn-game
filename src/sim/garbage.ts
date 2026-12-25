import { todayOf } from "./clock"
import type { Config } from "./config"
import { isHeldBy, without } from "./loose"
import type { GameState } from "./state"

/*
 * The big bin in the street. From the later days on it fills up with every bag that is
 * thrown in, and the first days, which have a story of their own, know nothing of that.
 */

/** Whether what is thrown in the big bin stays in it, on the day of a state. */
export const isFillingUp = (
  when: Pick<GameState, "step" | "playFrom">,
  config: Config,
): boolean => todayOf(when, config) >= config.garbage.fromDay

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
