import { CALLER } from "./booked"
import { MINUTES_PER_DAY, dayOf, minutesIntoDay, timeOf } from "./clock"
import type { Config } from "./config"
import { roomToKeep } from "./freeRooms"
import { isOnPhone } from "./phone"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { shared } from "./shared"
import type { Bookings, GameState, Guest } from "./state"
import type { World } from "./world"

/*
 * On some evenings somebody phones from outside, and asks for a room for the next day.
 * They say what they are like and what they pay, and get a yes or no. After a yes a room
 * is kept for them, and nobody else is offered it or gets its key. They come on that day,
 * see arrivals.ts, and say so at the desk. If the room isn't free or ready by then, or has
 * closed, they wait and complain as anybody else does. If nobody answers, or hangs up on them, they ask elsewhere: nobody
 * phones twice.
 *
 * They ring the same phone as guests do, by an id of their own, so that how long it
 * rings, and that there is one line, is up to phone.ts.
 */

/** Whether whoever phones from outside rings now, or is on the phone. */
export const isOnLine = ({
  phone,
  players,
}: Pick<GameState, "phone" | "players">): boolean =>
  phone.rings?.by === CALLER ||
  players.some(({ talk }) => talk?.guest === CALLER)

/**
 * The bookings of a day on which it is drawn whether somebody phones, who, and when. It is
 * more likely while the inn owes the bank, as if they knew.
 */
const planCall = (
  { kept, random: before }: Bookings,
  day: number,
  isOwing: boolean,
  { bookings: { percent, percentOwing, calls, who: all } }: Config,
): Bookings => {
  const chance = randomBelow(before, 100)
  const who = randomBelow(chance.random, all.length)
  const minute = numberIn(calls, who.random)
  const at = day * MINUTES_PER_DAY + minute.value
  return {
    ...{ random: minute.random, day },
    ...(chance.value < (isOwing ? percentOwing : percent) && {
      call: { at, who: all[who.value] },
    }),
    ...(kept && { kept }),
  }
}

/** Whether who booked a room is there and still after it: they have none, and don't leave. */
export const isAfterIt = (guest: Guest | undefined): boolean =>
  guest?.room === null && guest.plan !== "leave"

/**
 * Without a room that is kept once the day is over for which it was, or whoever it is for
 * has a room, be it that or another, has had enough of waiting, or was turned away.
 */
const withoutOver = (
  bookings: Bookings,
  { guests }: Pick<GameState, "guests">,
  today: number,
  config: Config,
): Bookings => {
  const { kept, ...others } = bookings
  const isOver =
    kept &&
    (dayOf(kept.at, config) < today ||
      (kept.guest !== undefined &&
        !isAfterIt(guests.find(({ id }) => id === kept.guest))))
  return isOver ? others : bookings
}

/** As after nobody took it, or somebody hung up. */
export const withoutCall = ({ call: _, ...others }: Bookings): Bookings => {
  void _
  return others
}

/** The phone and the bookings at the end of a step, once phone.ts has seen to those on it. */
export const stepBookings = (
  world: World,
  state: GameState,
  config: Config,
): Pick<GameState, "bookings" | "phone"> => {
  const { step, players, guests, phone } = state
  const { fromDay, calls, until } = config.bookings
  const now = timeOf(state, config)
  const today = dayOf(now, config)
  const minute = minutesIntoDay(now, config)
  let bookings = withoutOver(state.bookings, state, today, config)
  if (!world.phone || !world.wayOut) return { bookings, phone }

  if (today >= fromDay && bookings.day < today && minute >= calls.from)
    // As of the evening before, as the bill of this one is still to come
    bookings = planCall(
      withoutCall(bookings),
      today,
      state.paidUp < today - 1,
      config,
    )

  const { call } = bookings
  if (!call || isOnLine(state)) return { bookings, phone }
  // They have been on the phone, or nobody took it, or the line was busy for too long.
  if (call.room !== undefined || bookings.day !== today || minute >= until)
    return { bookings: withoutCall(bookings), phone }
  // Whoever stands at the desk without a room comes first.
  const isFree =
    !phone.rings &&
    !players.some(isOnPhone) &&
    !guests.some(({ plan }) => plan === "wait")
  const room =
    isFree && now >= call.at ? roomToKeep(world, state, config) : null
  if (room === null || bookings.kept) return { bookings, phone }
  return {
    bookings: { ...bookings, call: { ...call, room } },
    phone: { ...phone, rings: { by: CALLER, since: step } },
  }
}

/** The bookings after a yes to who is on the phone: when they come is drawn. */
export const keepRoom = (bookings: Bookings, config: Config): Bookings => {
  const { call, day, random: before } = bookings
  if (call?.room === undefined || bookings.kept) return bookings
  const { who, room } = call
  const { value, random } = numberIn(config.bookings.comes, before)
  const at = (day + 1) * MINUTES_PER_DAY + value
  return shared(bookings, { ...bookings, random, kept: { who, room, at } })
}
