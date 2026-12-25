import { MINUTES_PER_DAY, stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { settlePercy } from "@/src/sim/percy"
import { innWorld as world } from "@/src/sim/rooms"
import { createGame, type GameState } from "@/src/sim/state"

/** Noon on the first day on which anything can go wrong by chance, in a tidy, empty inn. */
const quietNoon = (players: readonly string[]): GameState => {
  const day = CONFIG.troubles.fromDay
  const noon = day * MINUTES_PER_DAY + 12 * 60
  const game = createGame(world, { seed: 1, players })
  return {
    ...game,
    step: stepsIn(noon - CONFIG.startMinute, CONFIG),
    ...{ guests: [], mud: [], goose: "gone" },
    keys: Object.fromEntries(Object.keys(game.keys).map((id) => [id, "rack"])),
    litter: Object.fromEntries(
      Object.keys(game.litter).map((id) => [id, { kind: "putAway" }]),
    ),
    mice: Object.fromEntries(
      Object.keys(game.mice).map((room) => [room, "gone"]),
    ),
    fire: { fed: noon, work: 0 },
    // All of these are as drawn for the day, and there is nothing to come on it.
    arrivals: { day, came: 0, due: [] },
    troubles: { ...game.troubles, day },
    phone: { ...game.phone, day },
  }
}

/** Percy Vale has settled in, and his mouse gets out before long: see trevor.ts. */
export const trevorsDay = (players: readonly string[]): GameState =>
  settlePercy(world, quietNoon(players), CONFIG)
