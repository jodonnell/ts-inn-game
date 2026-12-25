import { CONFIG } from "@/src/sim/config"
import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import type { World } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"

/** The day of the valuer in these tests, and when he comes. */
export const DAY_OF_HIS = CONFIG.troubles.fromDay
export const COMES = DAY_OF_HIS * DAY + 12 * HOUR

/** An empty inn at some time of the day on which he comes, as it has been drawn. */
export const valuersDay = (
  minutes = COMES - HOUR,
  players: readonly string[] = ["ann"],
  world: World = innWorld,
): GameState => {
  const night = fridayNight(world, { players })
  const keys = Object.fromEntries(
    Object.keys(night.keys).map((room) => [room, "rack" as const]),
  )
  const state: GameState = {
    ...{ ...at(night, minutes), guests: [], keys, closedRooms: [] },
    troubles: {
      ...{ random: 1, day: DAY_OF_HIS, seen: ["valuer"] },
      due: [{ id: "valuer", at: COMES }],
    },
  }
  return tick(world, state, {})
}
