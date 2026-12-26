import {
  cravingAt,
  isMachineFree,
  minutesByMachine,
  wantsCoffee,
} from "./coffee"
import { MINUTES_PER_DAY, dayOf, timeOf } from "./clock"
import { coldOf, isCozy, isCold, type AtTheFire } from "./cold"
import type { Config } from "./config"
import { stoveIn } from "./fire"
import { paceOf } from "./hangovers"
import { isKeptByMouse } from "./mice"
import { bedtimeOf, restingAt } from "./meters"
import { canStroll } from "./outings"
import { restlessnessAt } from "./restless"
import { isSleptIn } from "./morningAfter"
import { takenSeats, type Seat, type Seated } from "./seats"
import type { GameState, Guest } from "./state"
import { isStormedIn } from "./storm"
import { minutesToWalk } from "./ways"
import { distance, middleOf, roomAt, type World } from "./world"
import { staysInFor } from "./stories/company"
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
  | "bees"
  | "ring"
  | "phone"
  | "random"
  | "troubles"
  | "fire"
  | "fumes"
  | "party"
  | "wedding"
  | "stormIn"
> &
  Partial<Pick<GameState, "stories">>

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
  /** When their evening begins, if it isn't as ever. */
  begins?: number,
): number => {
  const { room, outing, trait, shift } = guest
  if (room === null) return -Infinity
  const { backBefore } = config.lobby
  const evening =
    begins ??
    dayOf(now, config) * MINUTES_PER_DAY + config.traits[trait].evening
  const due = Math.min(evening, bedtimeOf(guest, config), outing?.at ?? evening)
  const up = world.guestRooms[room].guestDestination
  const latest =
    due -
    backBefore -
    minutesToWalk(world, beside, up, config, paceOf(guest, config))
  return Math.min(latest, shift?.until ?? latest)
}

/**
 * By when somebody is to have got up from this seat who came down to sit by a good fire on
 * a freezing evening, or -Infinity while there is none: see cold.ts. Who works or has a
 * hangover doesn't come for that.
 */
export const latestByFire = (
  world: World,
  around: AtTheFire,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): number =>
  isCozy(around, config) && !guest.shift && !guest.hungover
    ? latestIn(world, guest, seat, now, config, coldOf(around, config)!.until)
    : -Infinity

/** Whether they have the time to go down for that, and sit there for a while. */
export const hasTimeByFire = (
  world: World,
  around: AtTheFire,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): boolean => {
  const pace = paceOf(guest, config)
  const takes = minutesToWalk(world, guest.place, seat.beside, config, pace)
  const until = now + takes + config.lobby.lasts.from
  return until <= latestByFire(world, around, guest, seat, now, config)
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
    : minutesToWalk(
        world,
        guest.place,
        seat.beside,
        config,
        paceOf(guest, config),
      )
  const { lasts } = isForCoffee && !guest.shift ? config.coffee : config.lobby
  const until = now + takes + lasts.from
  return until <= latestIn(world, guest, seat, now, config)
}

/**
 * Whether nothing keeps somebody in their room for now: they are up, stay on, and don't talk to
 * anybody, also on the phone. They may still wait for something there.
 */
export const canComeDown = (
  { players, mice, phone, guests, ring }: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { id, checksOut, abed, breakfast } = guest
  const today = dayOf(now, config)
  const isCalling =
    phone.rings?.by === id ||
    isInTalk(players, id) ||
    guests.some(({ onCall }) => onCall?.by === id)
  return (
    today < checksOut &&
    !abed &&
    !breakfast &&
    ringIn({ ring })?.by !== id &&
    !isCalling &&
    !isKeptByMouse(mice, guest)
  )
}

/** The same for who knows what they do on that day, and waits for nothing. */
export const isFree = (
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean =>
  guest.decided === dayOf(now, config) &&
  !guest.wants &&
  canComeDown(around, guest, now, config)

/** The seats that nobody sits or sleeps in, or is on the way to: see `takenSeats`. */
export const freeSeats = (
  world: World,
  around: Pick<Around, "step" | "playFrom" | "visit"> & Seated,
  config: Config,
): readonly Seat[] => {
  const taken = takenSeats(around)
  return world.seats.filter(
    ({ id, down }) => !taken.has(id) && !isSleptIn(world, around, down, config),
  )
}

/** And the spots to stand about at that are nobody's. */
export const freeSpots = (
  { spots = [] }: World,
  guests: GameState["guests"],
): readonly Seat[] =>
  spots.filter(({ id }) => !guests.some(({ seat }) => seat === id))

/**
 * The seats for somebody that nobody sits or sleeps in, or is on the way to. Those who work
 * need room for a laptop, which a chess table hasn't, and leave seats for others. On a day
 * on which nobody goes out, the others stand about if there is none: see stormIn.ts.
 */
export const seatsFor = (
  world: World,
  around: Around,
  { shift }: Guest,
  now: number,
  config: Config,
): readonly Seat[] => {
  const { guests, wedding } = around
  // They are for its guests.
  const isKept =
    wedding !== null &&
    timeOf(around, config) >= wedding.hour - config.wedding.keepsFree
  if (isKept) return []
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

/** The seat among these that is nearest to the stove, if there is any. */
const nearestToFire = (
  world: World,
  seats: readonly Seat[],
): Seat | undefined => {
  const stove = stoveIn(world.rooms[roomAt(world, world.desk)])
  if (!stove) return seats[0]
  const far = ({ down }: Seat) => distance(down, middleOf(stove))
  return seats.toSorted((one, other) => far(one) - far(other))[0]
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
  const { party } = around
  // Until they come down for that: see surpriseParty.ts
  if (party && !party.ends && party.guest === guest.id) return { does: "waits" }
  if (staysInFor(around, guest)) return { does: "waits" }
  if (
    (doing !== "reading" && doing !== "working") ||
    busyUntil === undefined ||
    (shift && !isWorkTime(guest, now)) ||
    !isFree(around, guest, now, config)
  )
    return { does: "waits" }
  if (restingAt(guest, now, config) === "sleeping") return { does: "sleeps" }

  if (isCozy(around, config) && !shift && !guest.hungover) {
    const seats = seatsFor(world, around, guest, now, config).filter((seat) =>
      hasTimeByFire(world, around, guest, seat, now, config),
    )
    const nearest = nearestToFire(world, seats)
    return nearest
      ? { does: "comesDown", seats: [nearest] }
      : { does: "staysIn" }
  }
  // With no fire to sit by they stay under their blankets.
  if (isCold(around, config) && !shift) return { does: "staysIn" }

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

  const { bees } = around
  const isBeset =
    bees !== undefined &&
    roomAt(world, bees.place) === roomAt(world, world.desk)
  const free = isBeset ? [] : seatsFor(world, around, guest, now, config)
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
