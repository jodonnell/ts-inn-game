import { isBooked } from "./booked"
import { todayOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { isMorningAfter } from "./morningAfter"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/** How far the game is, which says what day it is, and what is booked. */
export type When = Pick<
  GameState,
  "step" | "playFrom" | "visit" | "bookings" | "troubles"
>

/** Whether a room is kept on a later day, until it is sold: see reservation.ts. */
export const isKept = (
  { troubles: { reservation } }: Pick<GameState, "troubles">,
  room: string,
): boolean => reservation?.room === room && !reservation.sold

/** Whether the room that a guest has reserved is still kept for them. */
export const isKeptFor = (
  state: Pick<GameState, "troubles">,
  { reserves }: Pick<Guest, "reserves">,
): boolean => reserves !== undefined && isKept(state, reserves)

/**
 * Whether a room is kept all day for somebody who comes in the evening, and until they
 * have left in the morning: see morningAfter.ts. Its key stays on its hook until then,
 * and nobody is offered it. On a later day it is kept until whoever has reserved it has
 * a room. Who has slept there still checks out, and it can be made up as ever.
 */
export const isReservedByWorld = (
  world: World,
  when: Omit<When, "bookings">,
  room: string,
  config: Config = CONFIG,
): boolean => {
  const day = world.guestRooms[room]?.reservedOn
  return (
    isKept(when, room) ||
    (day !== undefined &&
      (day === todayOf(when, config) || isMorningAfter(world, when, config)))
  )
}

/** Whether a room is kept for somebody, either so or as they have booked it: see bookings.ts. */
export const isReserved = (
  world: World,
  when: When,
  room: string,
  config: Config = CONFIG,
): boolean =>
  isBooked(when, room) || isReservedByWorld(world, when, room, config)
