import {
  cravingAt,
  isMachineFree,
  minutesByMachine,
  wantsCoffee,
} from "./coffee"
import { MINUTES_PER_DAY, dayOf } from "./clock"
import type { Config } from "./config"
import { paceOf } from "./hangovers"
import { isKeptByMouse } from "./mice"
import { bedtimeOf, restingAt } from "./meters"
import { canStroll } from "./outings"
import { restlessnessAt } from "./restless"
import { isSleptIn } from "./morningAfter"
import type { Seat } from "./seats"
import type { GameState, Guest } from "./state"
import { isStormedIn } from "./storm"
import { minutesToWalk } from "./ways"
import type { World } from "./world"
import { isInTalk } from "./standing"
import { ringIn } from "./ring"

/*
 * What comes next in the day of a guest who is up in their room. First of all that is
 * what they have to do or wait for. Then it is bed, once they are tired enough. Then it
 * is what they want the most, if they want it enough: a coffee, or to get out, for a
 * walk if they can go on one and else to a seat in the lobby. If there is nothing of
 * that, they go on reading and working by turns: see days.ts.
 *
 * It is only asked here. What comes of it is done where the rest of it is: in
 * sitting.ts, outings.ts, days.ts and waking.ts.
 */

export type Next =
  | Readonly<{
      does:
        /** Something is due, or keeps them there. */
        "waits" | "sleeps" | "staysIn" | "goesOut"
    }>
  /** To one of these seats, also by way of the coffee machine. */
  | Readonly<{ does: "comesDown"; seats: readonly Seat[] }>

export type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "visit"
  | "players"
  | "guests"
  | "mice"
  | "ring"
  | "phone"
  | "random"
  | "stormIn"
>

/** Whether somebody is to be down at work now, but for breaks. */
export const isWorkTime = ({ shift }: Guest, now: number): boolean =>
  shift !== undefined && now >= shift.from && now < shift.until

/**
 * By when somebody is to have got up from this seat, to be back in time for what
 * comes next on their day: the evening, going to bed, or an outing. Or their work
 * down there is over.
 */
export const latestIn = (
  world: World,
  guest: Guest,
  { beside }: Seat,
  now: number,
  config: Config,
): number => {
  const { room, outing, trait, shift } = guest
  if (room === null) return -Infinity
  const { backBefore } = config.lobby
  const evening =
    dayOf(now, config) * MINUTES_PER_DAY + config.traits[trait].evening
  const due = Math.min(evening, bedtimeOf(guest, config), outing?.at ?? evening)
  const up = world.guestRooms[room].guestDestination
  const latest =
    due - backBefore - minutesToWalk(beside, up, config, paceOf(guest, config))
  return Math.min(latest, shift?.until ?? latest)
}

/**
 * Whether somebody has the time to walk to this seat, and sit there for a while: or
 * for as long as they drink, if they fetch a coffee on the way.
 */
export const hasTimeFor = (
  world: World,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
  isForCoffee = false,
): boolean => {
  const takes = isForCoffee
    ? minutesByMachine(world, guest, seat, config)
    : minutesToWalk(guest.place, seat.beside, config, paceOf(guest, config))
  const { lasts } = isForCoffee && !guest.shift ? config.coffee : config.lobby
  const until = now + takes + lasts.from
  return until <= latestIn(world, guest, seat, now, config)
}

/**
 * Whether somebody may leave their room for a while: they are up for the day, stay on,
 * and neither wait for something there nor talk to anybody, also on the phone.
 */
export const isFree = (
  { players, mice, phone, ring }: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { id, checksOut, decided, abed, wants, breakfast } = guest
  const today = dayOf(now, config)
  const isCalling = phone.rings?.by === id || isInTalk(players, id)
  return (
    today < checksOut &&
    decided === today &&
    !abed &&
    !wants &&
    ringIn({ ring })?.by !== id &&
    !breakfast &&
    !isCalling &&
    !isKeptByMouse(mice, guest)
  )
}

type Taken = Pick<GameState, "guests">

/** The seats that nobody sits or sleeps in, or is on the way to. */
export const freeSeats = (
  world: World,
  around: Pick<Around, "step" | "playFrom" | "visit" | "guests">,
  config: Config,
): readonly Seat[] =>
  world.seats.filter(
    ({ id, down }) =>
      !around.guests.some(({ seat }) => seat === id) &&
      !isSleptIn(world, around, down, config),
  )

/** And the spots to stand about at that are nobody's. */
export const freeSpots = (
  { spots = [] }: World,
  guests: Taken["guests"],
): readonly Seat[] =>
  spots.filter(({ id }) => !guests.some(({ seat }) => seat === id))

/**
 * The seats for somebody that nobody sits or sleeps in, or is on the way to. Those who work
 * need room for a laptop, which a chess table hasn't, and leave seats for others. On a day
 * on which nobody goes out, the others stand about if there is none: see stormIn.ts.
 */
const seatsFor = (
  world: World,
  around: Around,
  { shift }: Guest,
  now: number,
  config: Config,
): readonly Seat[] => {
  const { guests } = around
  const { worksHere } = config
  const free = freeSeats(world, around, config)
  if (!shift)
    return free.length === 0 && isStormedIn(around, now)
      ? freeSpots(world, guests)
      : free
  const others = guests.filter((each) => each.shift && each.seat !== undefined)
  return others.length < worksHere.atOnce
    ? free.filter(({ kind }) => kind !== "games")
    : []
}

/**
 * What a guest does next who is up in their room. Who only wants something first ends
 * what they are doing, but for a coffee they leave their desk at once, and anything for
 * getting out once they can't stand it any more. Who has a hangover goes for nothing
 * but a coffee. Who is to work in the lobby goes whenever they can, and not before.
 */
export const nextFor = (
  world: World,
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): Next => {
  const { doing, busyUntil, shift } = guest
  if (
    (doing !== "reading" && doing !== "working") ||
    busyUntil === undefined ||
    (shift && !isWorkTime(guest, now)) ||
    !isFree(around, guest, now, config)
  )
    return { does: "waits" }
  if (restingAt(guest, now, config) === "sleeping") return { does: "sleeps" }

  const { full, goFrom: usual } = config.restless
  const goFrom = isStormedIn(around, now)
    ? Math.min(usual, config.stormIn.goFrom)
    : usual
  const isDone = now >= busyUntil
  const urge = restlessnessAt(guest, now, config)
  const wantsOut = !guest.hungover && urge >= goFrom && (isDone || urge >= full)
  const isThirsty =
    (isDone || doing === "working") && wantsCoffee(world, guest, now, config)
  if (!isThirsty && !wantsOut && !(shift && isDone)) return { does: "staysIn" }

  const free = seatsFor(world, around, guest, now, config)
  const seatsWithTime = (isForCoffee: boolean) =>
    free.filter((seat) =>
      hasTimeFor(world, guest, seat, now, config, isForCoffee),
    )
  const comeDown = (seats: readonly Seat[]): Next =>
    seats.length > 0 ? { does: "comesDown", seats } : { does: "staysIn" }
  const forCoffee = isThirsty ? seatsWithTime(true) : []
  // They wait while somebody else is there, but not with their work.
  const canFetch =
    forCoffee.length > 0 && isMachineFree(world, around, guest, now, config)
  if (shift && !canFetch)
    return isDone ? comeDown(seatsWithTime(false)) : { does: "staysIn" }
  const isForCoffee =
    forCoffee.length > 0 && cravingAt(guest, now, config) >= urge
  if (shift || !wantsOut || isForCoffee)
    return canFetch ? comeDown(forCoffee) : { does: "staysIn" }
  return !isStormedIn(around, now) && canStroll(world, guest, now, config)
    ? { does: "goesOut" }
    : comeDown(seatsWithTime(false))
}
