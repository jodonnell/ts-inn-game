import { isOffFeet } from "@/src/sim/beds"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { headOut } from "@/src/sim/days"
import { freeSeats, freeSpots, isFree, latestIn } from "@/src/sim/routine"
import type { Seat } from "@/src/sim/seats"
import type { Guest } from "@/src/sim/state"
import { minutesToWalk } from "@/src/sim/ways"
import { findRoom, isInStreet, roomAt, type World } from "@/src/sim/world"
import { chance } from "@/src/outside/combat/sim/yard/chance"
import {
  breakfastTable,
  hasHandsFree,
  HELP_THEMSELVES,
  isAt,
  isForSomebody,
  setOutOf,
  TOO_LATE,
  todays,
  without,
  type Breakfast,
} from "./breakfast"
import { heldIn } from "./held"
import { keptSeatsOf } from "./residents"
import { hadOf, headsOf, isFed, portionsOf, withEaten } from "./portions"
import type { WholeState } from "./state"

/* The guests at breakfast: who comes down for it, and what becomes of it. See breakfast.ts. */

/** For so many minutes more they wait for who is on the way with it. */
const WAITS = 30
/** It is over then, or so long after it was set out if that is later. */
const OVER = { at: 10 * 60 + 30, after: 60 }
/** For so long somebody eats: at least, and up to so much more. */
const EATS = { least: 20, more: 12 }
/** Every so many steps one more sets off for it. */
const APART = 20

/** Whether they still have it in hand: they are up, at the inn, with nothing else in hand, and haven't walked off with the rest. */
const stillCarries = (
  world: World,
  state: WholeState,
  { carries, set }: Breakfast,
  config: Config,
): boolean => {
  const player = state.players.find(({ id }) => id === carries)
  if (!player || player.away || player.inBed !== undefined) return false
  if (isInStreet(world, player.place)) return false
  if (!hasHandsFree(state, player.id)) return false
  if (!set) return true
  // A step to the side isn't walking off.
  const near = { ...config, reach: 2 * config.reach }
  return isAt(world, player.place, breakfastTable(world), near)
}

/** Whether somebody eats there now: they have a seat in the lobby, or stand about. */
const isDown = ({ plan }: Guest) => plan === "sit" || plan === "stand"
/** Whether they take something along as they go, for good. */
const isLeaving = (guest: Guest) => guest.plan === "checkOut"

/** Whether they are up in their room. With a hangover nobody thinks of food. */
const isUpIn = ({ plan, room, doing, hungover }: Guest): boolean =>
  room !== null &&
  !hungover &&
  plan === "stay" &&
  (doing === "reading" ||
    doing === "working" ||
    doing === "toBed" ||
    doing === "toDesk")

/** Whether somebody has the time to go there and eat. */
const hasTime = (
  world: World,
  state: WholeState,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): boolean => {
  const walks = minutesToWalk(world, guest.place, seat.beside, config)
  const until = now + walks + EATS.least + EATS.more
  // Who leaves today isn't free as others are, but only has to be back for that.
  if (guest.checksOut <= dayOf(now, config))
    return guest.checkOutAt !== undefined && until + walks <= guest.checkOutAt
  return (
    isFree(state, guest, now, config) &&
    until <= latestIn(world, guest, seat, now, config)
  )
}

/** The guests with one more on the way down, if anybody can come now. */
const withOneMore = (
  world: World,
  state: WholeState,
  { had }: Breakfast,
  now: number,
  config: Config,
): WholeState["guests"] => {
  const { guests, town } = state
  const isTurn = state.step % APART === 0
  const held = heldIn(town!)
  const fed = hadOf(town!, "food", dayOf(now, config))
  const lobby = roomAt(world, world.desk)
  const free = [
    ...freeSeats(world, { ...state, ...keptSeatsOf(town, guests) }),
    ...freeSpots(world, guests),
  ].filter(({ beside }) => findRoom(world, beside) === lobby)
  const [seat] = free
  if (!seat) return guests
  const next = guests.find(
    (guest) =>
      isUpIn(guest) &&
      // Who gets none of it doesn't come down for it.
      fed.includes(guest.id) &&
      // Who has got up for it goes at once, before they lie down again.
      (isTurn || !isOffFeet(guest)) &&
      !had.includes(guest.id) &&
      !held.includes(guest.id) &&
      hasTime(world, state, guest, seat, now, config),
  )
  if (!next) return guests
  const going = headOut(next, "goSit")
  // Their seat is only theirs once they are on their feet: see `setOff` in sitting.ts.
  const sent = going.plan === "goSit" ? { ...going, seat: seat.id } : going
  return guests.map((guest) => (guest === next ? sent : guest))
}

/** Whether nobody is left who may still come, or is at it. */
const isAllDone = (
  { guests, town }: WholeState,
  { day, had }: Breakfast,
): boolean =>
  guests.every(
    (guest) =>
      guest.room === null ||
      guest.hungover ||
      heldIn(town!).includes(guest.id) ||
      !hadOf(town!, "food", day).includes(guest.id) ||
      guest.plan === "out" ||
      guest.plan === "leave" ||
      (had.includes(guest.id) && !isDown(guest)),
  )

/** While it stands there: who comes, who has had some, and what they make of it. */
const serving = (
  world: World,
  state: WholeState,
  breakfast: Breakfast,
  config: Config,
): WholeState => {
  const town = state.town!
  const set = breakfast.set!
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const came = state.guests.filter(
    (guest) =>
      guest.room !== null &&
      (isDown(guest) || isLeaving(guest)) &&
      !breakfast.had.includes(guest.id),
  )
  const had =
    came.length === 0
      ? breakfast.had
      : [...breakfast.had, ...came.map(({ id }) => id)]
  const lasts = (id: string) =>
    EATS.least + chance(town.seed, `eats ${id}`, breakfast.day, EATS.more + 1)
  // Nobody knows how thin it is while more may still come.
  const isThin = set.how === "thin" && breakfast.carries === undefined
  const eating = withOneMore(world, state, { ...breakfast, had }, now, config)
  const guests = eating.map((guest) => {
    // Who has just sat down, and isn't there to work
    const isHere =
      guest.busyUntil === undefined &&
      guest.shift === undefined &&
      isDown(guest) &&
      came.some(({ id }) => id === guest.id)
    const isSad = isThin && had.includes(guest.id) && !guest.thinBreakfast
    if (!isSad && !isHere) return guest
    return {
      ...guest,
      ...(isHere && { busyUntil: Math.floor(now) + lasts(guest.id) }),
      ...(isSad && { thinBreakfast: true as const }),
    }
  })
  const isSame = guests.every((guest, i) => guest === state.guests[i])
  const next = { ...breakfast, had }
  const isLate =
    minute >= OVER.at &&
    now - timeOf({ ...state, step: set.since }, config) >= OVER.after
  const isOver =
    breakfast.carries === undefined &&
    (isLate || isAllDone({ ...state, guests }, next))
  if (isSame && had === breakfast.had && !isOver) return state
  return {
    ...state,
    guests: isSame ? state.guests : guests,
    town: {
      ...town,
      breakfast: { ...next, ...(isOver && { isOver }) },
      ...(isOver && { dishes: true as const }),
    },
  }
}

/** The inn after a step of the morning. */
export const stepBreakfast = (
  world: World,
  was: WholeState,
  config: Config,
): WholeState => {
  let state = was
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  if (minute < config.bedtime.wakeAt) return state
  const day = dayOf(now, config)
  let breakfast = todays(state.town!, day)
  const { carries } = breakfast
  if (
    carries !== undefined &&
    (minute >= HELP_THEMSELVES + WAITS ||
      !stillCarries(world, state, breakfast, config))
  ) {
    breakfast = without(breakfast)
    state = { ...state, town: { ...state.town!, breakfast } }
  }
  const town = state.town!
  if (breakfast.set)
    return breakfast.isOver ? state : serving(world, state, breakfast, config)
  const isTheirs = minute >= HELP_THEMSELVES && breakfast.carries === undefined
  if (isFed(town, day) || !isTheirs || portionsOf(town) === 0) return state
  if (minute >= TOO_LATE || !isForSomebody(state)) return state
  const set = { since: state.step, how: "alone" } as const
  const { thin, more, doesFor } = setOutOf(state, config)
  const heads = headsOf(state)
  return {
    ...state,
    town: {
      ...withEaten(town, thin + more, heads, day, doesFor),
      breakfast: { ...breakfast, set, isOver: true },
    },
  }
}
