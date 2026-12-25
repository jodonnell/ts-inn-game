import { CONFIG, type Config } from "./config"
import { truckOn } from "./garbage"
import { gameFrom } from "./laterDay"
import type { GameState } from "./state"
import type { World } from "./world"

/*
 * A game that begins on the first morning on which the garbage truck comes, a little before
 * it does: to try that out, as laterDay.ts does it for the events that are drawn.
 */

/** How long before the truck it begins, in minutes of the clock. */
// A minute: enough for one player to bring the big bag out, if they go straight for it
const BEFORE = 100

/** What waits for it: so many bags in the big can, and in the big bin already. */
const WAITING = { inCan: 5, inBigBin: 3 }

const filled = (all: Readonly<Record<string, number>>, count: number) =>
  Object.fromEntries(Object.keys(all).map((room) => [room, count]))

/** Nothing else goes wrong on that day, which is the first with a truck, from this one on. */
export const garbageMorning = (
  world: World,
  {
    from = 0,
    ...options
  }: Readonly<{ seed: number; players: readonly string[]; from?: number }>,
  config: Config = CONFIG,
): GameState => {
  let day = Math.max(from, config.garbage.fromDay)
  while (truckOn(day, config) === undefined) day += 1
  return gameFrom(
    ...([world, options, truckOn(day, config)! - BEFORE] as const),
    (morning) => ({
      ...{ ...morning, troubles: { ...morning.troubles, day } },
      cans: filled(morning.cans, WAITING.inCan),
      dumpsters: filled(morning.dumpsters, WAITING.inBigBin),
    }),
    config,
  )
}
