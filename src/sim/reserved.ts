import { dayOf, minutesAt, playStepAt } from "./clock"
import { CONFIG, type Config } from "./config"
import type { GameState } from "./state"
import type { World } from "./world"

/** How far the game is, which says what day it is. */
export type When = Pick<GameState, "step" | "playFrom">

/**
 * Whether a room is kept all day for somebody who comes in the evening. Its key stays
 * on its hook, and nobody is offered it. Who has slept there still checks out, and it
 * can be made up as ever.
 */
export const isReserved = (
  { guestRooms }: Pick<World, "guestRooms">,
  when: When,
  room: string,
  config: Config = CONFIG,
): boolean => {
  const day = guestRooms[room]?.reservedOn
  return (
    day !== undefined &&
    day === dayOf(minutesAt(playStepAt(when), config), config)
  )
}
