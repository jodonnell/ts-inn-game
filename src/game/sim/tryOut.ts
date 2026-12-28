import { createGame } from "@/src/sim/state"
import { NIGHTS } from "@/src/outside/town/sim/map/town"
import { firstStroll } from "@/src/outside/town/sim/stroll"
import type { MapId } from "@/src/outside/combat/sim/yard/arena"
import type { World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import { firstYard } from "@/src/outside/combat/sim/yard/create"
import { WET_STROLLS } from "./config"
import type { WholeState } from "./state"
import { weatherFrom, withWeather } from "./weather"

/*
 * Games that are a fight from the start, to try that out: see barTryOut.ts for another such
 * game. The inn stands still behind it, and none of it is ever saved.
 */

/** A game that is a fight in the yard. */
export const nightInYard = (
  world: World,
  options: Readonly<{ seed: number; players: readonly string[] }>,
): WholeState => {
  const game = createGame(world, options)
  return { ...game, yard: firstYard("front", { ...options, step: game.step }) }
}

/** A game that is a stroll from the start. */
export const strollInTown = (
  world: World,
  {
    isQuiet = false,
    night,
    hour,
    ...options
  }: Readonly<{
    seed: number
    players: readonly string[]
    /** Nobody else is about. */
    isQuiet?: boolean
    /** Which it is of those of the map, or any. */
    night?: number
    /** At which hour of the day it begins, if not at night. */
    hour?: number
    map?: MapId
  }>,
): WholeState => {
  const game = createGame(world, options)
  const which = (night ?? chance(options.seed, "night", 0, NIGHTS)) % NIGHTS
  const stroll = {
    night: which,
    ...(isQuiet && { quiet: true as const }),
    ...(hour !== undefined && { minute: Math.floor(hour * 60) }),
  }
  const yard = firstStroll(stroll, { ...options, step: game.step })
  return withWeather(
    { ...game, weather: weatherFrom(options.seed), yard },
    WET_STROLLS.has(which) ? "rain" : "dry",
  )
}
