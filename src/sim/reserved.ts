import { dayOf, minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import { isMorningAfter } from "./morningAfter"
import type { GameState } from "./state"
import type { World } from "./world"

/** How far the game is, which says what day it is. */
export type When = Pick<GameState, "step" | "playFrom" | "visit">

/**
 * Whether a room is kept all day for somebody who comes in the evening, and until they
 * have left in the morning: see morningAfter.ts. Its key stays on its hook until then,
 * and nobody is offered it. Who has slept there still checks out, and it can be made up
 * as ever.
 */
export const isReserved = (
  world: World,
  when: When,
  room: string,
  config: Config = CONFIG,
): boolean => {
  const day = world.guestRooms[room]?.reservedOn
  return (
    day !== undefined &&
    (day === dayOf(minutesAt(playStepAt(when), config), config) ||
      isMorningAfter(world, when, config))
  )
}
