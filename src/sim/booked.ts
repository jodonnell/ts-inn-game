import { priceOfNight } from "./betterBeds"
import type { CallerId, Config } from "./config"
import type { LineId } from "./dialogue"
import type { Bookings, GameState } from "./state"

/*
 * What there is to know of a room that somebody has booked on the phone: see bookings.ts,
 * which is what they do.
 */

/** Who phones from outside. They are no guest yet, so this is the id of whoever it is. */
export const CALLER = "caller"

type Booked = Pick<GameState, "bookings">

/** What each says on the phone, as somebody answers. */
export const ASKS_TO_BOOK = {
  planner: "plannerAsks",
  henParty: "hensAsk",
  fussy: "fussyAsks",
  thermos: "thermosAsks",
} as const satisfies Record<CallerId, LineId>

/** And at the desk, as they come for their room. */
export const COMES_FOR_ROOM = {
  planner: "hasBooked",
  henParty: "hensArrive",
  fussy: "fussyArrives",
  thermos: "thermosArrives",
} as const satisfies Record<CallerId, LineId>

/** The room that whoever is on the phone would get, if anybody is. */
export const roomAskedFor = ({ bookings }: Booked): string | null =>
  bookings.call?.room ?? null

/** Whether a room is kept for somebody, whether they are there yet or not. */
export const isBooked = ({ bookings }: Booked, room: string): boolean =>
  bookings.kept?.room === room

/** The bookings once a room has closed, which can't be kept for anybody any more. */
export const withoutRoom = (bookings: Bookings, closed: string): Bookings => {
  if (bookings.kept?.room !== closed) return bookings
  const { room: _, ...kept } = bookings.kept
  void _
  return { ...bookings, kept }
}

/** The room that is kept for a guest who has come for it. */
export const roomBookedFor = (
  { bookings: { kept } }: Booked,
  guestId: string,
): string | null => (kept?.guest === guestId && kept.room) || null

/** Whether whoever a room is kept for has come, so that its key is wanted. */
export const isBookedGuestHere = ({ bookings }: Booked): boolean =>
  bookings.kept?.guest !== undefined

/** What somebody who books a room pays for all of their nights there, if they are happy. */
export const priceFor = (
  state: Pick<GameState, "innOwns">,
  who: CallerId,
  room: string,
  config: Config,
): number => {
  const { pays, nights } = config.bookings.callers[who]
  return Math.round((nights * priceOfNight(state, room, config) * pays) / 100)
}
