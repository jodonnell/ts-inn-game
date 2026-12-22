import { isUpset } from "./beds"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { getUp, headOut } from "./days"
import { isKeptByLeak } from "./leaks"
import { bedtimeOf } from "./meters"
import { numberIn, randomBelow } from "./random"
import { seatWith, type Seat } from "./seats"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { minutesToWalk } from "./ways"
import type { World } from "./world"

/*
 * Guests who stay in by day come down now and then to sit in the lobby for a while,
 * and go back up. It is a break from what they do in their room by turns: see
 * days.ts. Their seat is theirs from when they set off until they have got up from
 * it. They are always back well before anything else they are to do, so nothing
 * comes due meanwhile.
 */

type Around = Pick<
  GameState,
  "step" | "playFrom" | "players" | "guests" | "leaks" | "phone" | "random"
>

/**
 * By when somebody is to have got up from this seat, to be back in time for what
 * comes next on their day: the evening, going to bed, or an outing.
 */
const latestIn = (
  world: World,
  guest: Guest,
  { beside }: Seat,
  now: number,
  config: Config,
): number => {
  const { room, outing, trait } = guest
  if (room === null) return -Infinity
  const { backBefore } = config.lobby
  const evening =
    dayOf(now, config) * MINUTES_PER_DAY + config.traits[trait].evening
  const due = Math.min(evening, bedtimeOf(guest, config), outing?.at ?? evening)
  const up = world.guestRooms[room].guestDestination
  return due - backBefore - minutesToWalk(beside, up, config)
}

/** Whether somebody has the time to walk to this seat, and sit there for a while. */
const hasTimeFor = (
  world: World,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): boolean => {
  const takes = minutesToWalk(guest.place, seat.beside, config)
  const until = now + takes + config.lobby.lasts.from
  return until <= latestIn(world, guest, seat, now, config)
}

/**
 * Whether somebody may leave their room for a while: they are up for the day and
 * well, stay on, and neither wait for something there nor talk to anybody, also on
 * the phone.
 */
const isFree = (
  { players, leaks, phone }: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { id, checksOut, decided, abed, hungover, wants } = guest
  const today = dayOf(now, config)
  const isCalling =
    phone.rings?.by === id || players.some(({ talk }) => talk?.guest === id)
  return (
    today < checksOut &&
    decided === today &&
    !abed &&
    !hungover &&
    !wants &&
    !isCalling &&
    !isKeptByLeak(leaks, guest)
  )
}

/** The seats that nobody sits in, or is on the way to. */
const freeSeats = ({ seats }: World, guests: readonly Guest[]) =>
  seats.filter(({ id }) => !guests.some(({ seat }) => seat === id))

const withoutSeat = ({ seat: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

type Drawn = Readonly<{ guest: Guest; random: number }>

/** Somebody who has a seat, and is about to leave their room for it. */
const setOff = (
  world: World,
  around: Around,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): Guest => {
  // They calm down first, and then see whether there is still time.
  if (isUpset(guest.doing)) return guest
  return isFree(around, guest, now, config) &&
    hasTimeFor(world, guest, seat, now, config)
    ? { ...headOut(guest, "goSit"), seat: seat.id }
    : withoutSeat(guest)
}

/**
 * Somebody who is done with what they did in their room, and may go down next.
 * Whether they do, and to which seat, is only drawn if they can.
 */
const mayGoDown = (
  world: World,
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
  random: number,
): Drawn => {
  const { doing, busyUntil } = guest
  const isDone =
    (doing === "reading" || doing === "working") &&
    busyUntil !== undefined &&
    now >= busyUntil
  if (!isDone || !isFree(around, guest, now, config)) return { guest, random }
  const seats = freeSeats(world, around.guests).filter((seat) =>
    hasTimeFor(world, guest, seat, now, config),
  )
  if (seats.length === 0) return { guest, random }
  const chance = randomBelow(random, 100)
  if (chance.value >= config.lobby.percent)
    return { guest, random: chance.random }
  const drawn = randomBelow(chance.random, seats.length)
  const seat = seats[drawn.value]
  return {
    guest: setOff(world, around, guest, seat, now, config),
    random: drawn.random,
  }
}

/** Somebody who sits there, until it is time to go back up. */
const sitOn = (
  world: World,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
  random: number,
): Drawn => {
  const { busyUntil, ...others } = guest
  if (busyUntil === undefined) {
    const drawn = numberIn(config.lobby.lasts, random)
    const latest = latestIn(world, guest, seat, now, config)
    const until = Math.min(Math.floor(now) + drawn.value, latest)
    return {
      guest: { ...guest, busyUntil: Math.max(0, until) },
      random: drawn.random,
    }
  }
  if (now < busyUntil) return { guest, random }
  // To go on with their day from there, once they are back
  return {
    guest: { ...others, plan: "goUp", doing: getUp("seat", "toBed") },
    random,
  }
}

/**
 * The guests as they begin a step, some of them on their way down to sit in the
 * lobby, or about to go back up. They go one at a time, so that no two can take the
 * same seat.
 */
export const stepSitting = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const { step, playFrom } = state
  const now = minutesAt(playStepAt({ step: step + 1, playFrom }), config)
  const stepOne = (around: Around, guest: Guest): Drawn => {
    const { random } = around
    const seat = seatWith(world, guest.seat)
    if (guest.plan === "sit" && seat)
      return sitOn(world, guest, seat, now, config, random)
    if (guest.plan !== "stay") return { guest, random }
    return seat
      ? { guest: setOff(world, around, guest, seat, now, config), random }
      : mayGoDown(world, around, guest, now, config, random)
  }
  const { guests, random } = state.guests.reduce<Around>((around, guest) => {
    const next = stepOne(around, guest)
    return {
      ...around,
      random: next.random,
      guests: around.guests.map((each) => (each === guest ? next.guest : each)),
    }
  }, state)
  return { guests: shared(state.guests, guests), random }
}
