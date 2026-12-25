import { MASTER_BEDROOM, ROOM_5 } from "./dialogue"
import { roomBookedFor } from "./booked"
import { todayOf } from "./clock"
import { CONFIG, type Config } from "./config"
import { wrongIn } from "./faults"
import { canBeGiven, isClosing, roomsToGiveIn, type Givable } from "./openRooms"
import { isReserved, type When } from "./reserved"
import type { GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import type { World } from "./world"

/*
 * Which rooms a guest could have.
 */

/** Whether a guest has a room, and doesn't only say that they booked it. */
export const isHad = (guests: readonly Guest[], room: string) =>
  guests.some((guest) => guest.room === room && guest.plan !== "leave")

/**
 * Whether a guest has a room, or one other than some guest. Who leaves doesn't
 * any more, though it is still known which they had. Whose room two say they booked is
 * theirs until that is settled.
 */
export const isTaken = (
  guests: readonly Guest[],
  room: string | null,
  exceptBy?: string,
) =>
  guests.some(
    ({ id, room: has, claims, plan }) =>
      (has === room || (claims !== undefined && claims.room === room)) &&
      plan !== "leave" &&
      id !== exceptBy,
  )

/** What tells which rooms are kept, and which are closed or about to be. */
export type WhenOpen = When & Givable

/** What tells which rooms are free, and which of them are ready. */
type Rooms = WhenOpen &
  Pick<
    GameState,
    | "guests"
    | "fixtures"
    | "litter"
    | "bags"
    | "towels"
    | "cups"
    | "trays"
    | "keepsakes"
    | "linen"
    | "numbers"
  >

/** Whether a room is there to be given to anybody: nobody has it, nor is it kept. */
const isFreeIn = (
  world: World,
  state: WhenOpen & Pick<GameState, "guests">,
  room: string,
): boolean =>
  !isTaken(state.guests, room) &&
  canBeGiven(world, state, room) &&
  !isReserved(world, state, room)

/** Whether a room could be given to anybody at once, with nothing left to do in it. */
export const isReadyToGive = (
  world: World,
  state: Rooms,
  room: string,
): boolean =>
  isFreeIn(world, state, room) && wrongIn(world, state, room) === null

/** A room that a guest could have instead of theirs, at once, if there is one. */
export const otherRoomFor = (world: World, state: Rooms): string | null =>
  roomsToGiveIn(world, state).find((room) =>
    isReadyToGive(world, state, room),
  ) ?? null

/**
 * The room to offer who asks for one in place of Room 5: one that is ready, or if none is
 * and somebody has Room 5 or it is closed, any that is free. It is null if that is still
 * the one to offer. The master bedroom has an answer of its own.
 */
export const roomToOffer = (world: World, state: Rooms): string | null => {
  const isReady = (room: string) =>
    !Object.hasOwn(world.rooms, room) || wrongIn(world, state, room) === null
  const has5 = isFreeIn(world, state, ROOM_5)
  if (has5 && isReady(ROOM_5)) return null
  const free = roomsToGiveIn(world, state).filter(
    (room) => room !== MASTER_BEDROOM && isFreeIn(world, state, room),
  )
  return free.find(isReady) ?? (has5 ? null : free[0]) ?? null
}

/** The room for who has reserved one that is sold: any that is free, a ready one first. */
export const roomInstead = (world: World, state: Rooms): string | null => {
  const free = roomsToGiveIn(world, state).filter((room) =>
    isFreeIn(world, state, room),
  )
  const ready = free.find((room) => wrongIn(world, state, room) === null)
  return ready ?? free[0] ?? null
}

/** The room that is reserved, for who offers more. */
export const roomForSale = (
  _: World,
  { troubles }: Pick<GameState, "troubles">,
): string | null => troubles.reservation?.room ?? null

/** Whether no room is left for anybody, or for this guest, who may have booked one. */
export const isFull = (
  world: World,
  guests: readonly Guest[],
  when: WhenOpen,
  guestId = "",
) =>
  roomsToGiveIn(world, when).every(
    (room) =>
      isTaken(guests, room) ||
      (isReserved(world, when, room) && roomBookedFor(when, guestId) !== room),
  )

/**
 * The rooms that nobody can be given now, though they are open: one that is kept for
 * somebody else, and those that the storm is about to get into.
 */
export const keptRoomsOf = (world: World, when: WhenOpen): readonly string[] =>
  Object.keys(world.guestRooms).filter(
    (room) => isReserved(world, when, room) || isClosing(world, when, room),
  )

/** Whether somebody has moved into their room, and is out of it for good by a day. */
const isGoneBy = (guest: Guest, day: number) =>
  guest.checksOut <= day &&
  (isStayingOn(guest) || guest.plan === "bringKey" || guest.plan === "checkOut")

/** What tells whether a room can be kept for the next day. */
type Keeping = WhenOpen & Pick<GameState, "guests">

/** Whether an open room can be kept for somebody who comes tomorrow. */
export const canBeKept = (
  world: World,
  state: Keeping,
  room: string,
  config: Config = CONFIG,
): boolean =>
  canBeGiven(world, state, room, config) &&
  !isReserved(world, state, room, config) &&
  state.guests.every(
    (guest) =>
      guest.room !== room ||
      guest.plan === "leave" ||
      isGoneBy(guest, todayOf(state, config) + 1),
  )

/**
 * The room to keep for somebody who comes tomorrow: one that nobody has now, or else one
 * whose guest leaves by then.
 */
export const roomToKeep = (
  world: World,
  state: Keeping,
  config: Config = CONFIG,
): string | null => {
  const all = Object.keys(world.guestRooms).filter((room) =>
    canBeKept(world, state, room, config),
  )
  return all.find((room) => !isTaken(state.guests, room)) ?? all[0] ?? null
}
