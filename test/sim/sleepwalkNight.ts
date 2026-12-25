import { stepsIn } from "@/src/sim/clock"
import { CONFIG } from "@/src/sim/config"
import { innWorld as world } from "@/src/sim/rooms"
import { isWalker } from "@/src/sim/sleepwalking"
import type { GameState } from "@/src/sim/state"
import type { Place } from "@/src/sim/world"
import { at, DAY, fridayNight, HOUR } from "./saturday"

/*
 * A night on which somebody gets up asleep. It is Friday's, as the whole inn sleeps in
 * its beds then: in a game nobody does before Sunday.
 */

export const WALKS_AT = DAY + 2 * HOUR

/** A moment before it, with the player up, at some place. */
export const beforeWalk = (
  place: Place,
  players: readonly string[] = ["ann"],
): GameState => {
  const night = at(fridayNight(world, { players }), WALKS_AT - 1)
  return {
    ...night,
    players: night.players.map((player) => ({ ...player, place })),
    troubles: {
      ...{ random: 1, day: 0, seen: ["sleepwalker"] },
      due: [{ id: "sleepwalker", at: WALKS_AT }],
    },
  }
}

export const walkerOf = ({ guests }: GameState) => guests.find(isWalker)

/** The longest that any of it takes. */
export const LONGEST = stepsIn(2 * HOUR, CONFIG)
