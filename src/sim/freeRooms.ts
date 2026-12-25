import { MASTER_BEDROOM, ROOM_5 } from "./dialogue"
import { wrongIn } from "./faults"
import { isClosed, openRoomsIn } from "./openRooms"
import { isReserved, type When } from "./reserved"
import type { GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * Which rooms a guest could have.
 */

/**
 * Whether a guest has a room, or one other than some guest. Who leaves doesn't
 * any more, though it is still known which they had.
 */
export const isTaken = (
  guests: readonly Guest[],
  room: string | null,
  exceptBy?: string,
) =>
  guests.some(
    (guest) =>
      guest.room === room && guest.plan !== "leave" && guest.id !== exceptBy,
  )

/** What tells which rooms are kept, and which are closed. */
export type WhenOpen = When & Pick<GameState, "closedRooms">

/** What tells which rooms are free, and which of them are ready. */
type Rooms = WhenOpen &
  Pick<
    GameState,
    "guests" | "fixtures" | "litter" | "bags" | "towels" | "cups" | "linen"
  >

/** A room that a guest could have instead of theirs, at once, if there is one. */
export const otherRoomFor = (world: World, state: Rooms): string | null =>
  openRoomsIn(world, state).find(
    (room) =>
      !isTaken(state.guests, room) &&
      !isReserved(world, state, room) &&
      wrongIn(world, state, room) === null,
  ) ?? null

/**
 * The room to offer who asks for one, once somebody has Room 5 or it is closed: not the
 * master bedroom, which has an answer of its own. One that is ready comes first.
 */
export const roomToOffer = (world: World, state: Rooms): string | null => {
  if (!isTaken(state.guests, ROOM_5) && !isClosed(world, state, ROOM_5))
    return null
  const free = openRoomsIn(world, state).filter(
    (room) => room !== MASTER_BEDROOM && !isTaken(state.guests, room),
  )
  const ready = free.find((room) => wrongIn(world, state, room) === null)
  return ready ?? free[0] ?? null
}

/** Whether no room is left for anybody. */
export const isFull = (
  world: World,
  guests: readonly Guest[],
  when: WhenOpen,
) =>
  openRoomsIn(world, when).every(
    (room) => isTaken(guests, room) || isReserved(world, when, room),
  )

/** The room that is kept for somebody else now, if any. */
export const keptRoomOf = (world: World, when: When): string | undefined =>
  Object.keys(world.guestRooms).find((room) => isReserved(world, when, room))
