import { isUpset } from "./beds"
import {
  isMachineFree,
  minutesByMachine,
  wantsCoffee,
  withoutCup,
} from "./coffee"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { getUp, headOut } from "./days"
import { paceOf } from "./hangovers"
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
 *
 * Those who work from the lobby do it there for most of a workday, with a break or
 * two up in their room. They go by the same rules, but as soon as it is time.
 *
 * Who wants a coffee goes down for that, and fetches it on the way: see coffee.ts.
 */

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "guests"
  | "leaks"
  | "phone"
  | "random"
  | "report"
>

/** Whether somebody is to be down at work now, but for breaks. */
const isWorkTime = ({ shift }: Guest, now: number): boolean =>
  shift !== undefined && now >= shift.from && now < shift.until

/**
 * By when somebody is to have got up from this seat, to be back in time for what
 * comes next on their day: the evening, going to bed, or an outing. Or their work
 * down there is over.
 */
const latestIn = (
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
const hasTimeFor = (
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
 * Whether somebody may leave their room for a while: they are up for the day, stay on, and neither wait for something there nor talk to anybody, also on
 * the phone.
 */
const isFree = (
  { players, leaks, phone }: Around,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const { id, checksOut, decided, abed, wants } = guest
  const today = dayOf(now, config)
  const isCalling =
    phone.rings?.by === id || players.some(({ talk }) => talk?.guest === id)
  return (
    today < checksOut &&
    decided === today &&
    !abed &&
    !wants &&
    !isCalling &&
    !isKeptByLeak(leaks, guest)
  )
}

/**
 * The seats for somebody that nobody sits in, or is on the way to. Those who work
 * need room for a laptop, which a chess table hasn't, and leave seats for others.
 */
const seatsFor = (
  { seats }: World,
  { shift }: Guest,
  guests: readonly Guest[],
  { worksHere }: Config,
): readonly Seat[] => {
  const free = seats.filter(({ id }) => !guests.some(({ seat }) => seat === id))
  if (!shift) return free
  const others = guests.filter((each) => each.shift && each.seat !== undefined)
  return others.length < worksHere.atOnce
    ? free.filter(({ kind }) => kind !== "games")
    : []
}

const withoutSeat = ({ seat: _, ...guest }: Guest): Guest => {
  void _
  return guest
}

type Drawn = Readonly<{ guest: Guest; random: number }>

/** Somebody who has a seat, and is about to leave their room for it, or a coffee first. */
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
  if (!isFree(around, guest, now, config)) return withoutSeat(guest)
  const isForCoffee =
    wantsCoffee(world, around, guest, now, config) &&
    isMachineFree(world, around, guest, now, config) &&
    hasTimeFor(world, guest, seat, now, config, true)
  // With a hangover they go for nothing else.
  const isForSeat =
    !isForCoffee &&
    !guest.hungover &&
    hasTimeFor(world, guest, seat, now, config)
  return isForCoffee || isForSeat
    ? { ...headOut(guest, isForCoffee ? "getCoffee" : "goSit"), seat: seat.id }
    : withoutSeat(guest)
}

/**
 * Somebody who is done with what they did in their room, and may go down next.
 * Whether they do, and to which seat, is only drawn if they can. Who is to work there
 * goes whenever they can, and not before. Who wants a coffee goes for that, also from
 * their desk. While somebody else does, they wait for it, but not with their work.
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
  const wants = wantsCoffee(world, around, guest, now, config)
  if (!isDone && !(wants && doing === "working")) return { guest, random }
  if (!isFree(around, guest, now, config)) return { guest, random }
  if (guest.shift && !isWorkTime(guest, now)) return { guest, random }
  const free = seatsFor(world, guest, around.guests, config)
  const forCoffee = free.filter(
    (seat) => wants && hasTimeFor(world, guest, seat, now, config, true),
  )
  const isNext =
    forCoffee.length > 0 && isMachineFree(world, around, guest, now, config)
  if (!isNext && (!isDone || (forCoffee.length > 0 && !guest.shift)))
    return { guest, random }
  const seats = isNext
    ? forCoffee
    : free.filter((seat) => hasTimeFor(world, guest, seat, now, config))
  if (seats.length === 0) return { guest, random }
  let next = random
  if (!guest.shift && !isNext) {
    const chance = randomBelow(random, 100)
    next = chance.random
    if (chance.value >= config.lobby.percent) return { guest, random: next }
  }
  const drawn = randomBelow(next, seats.length)
  const seat = seats[drawn.value]
  return {
    guest: setOff(world, around, guest, seat, now, config),
    random: drawn.random,
  }
}

/**
 * Until when somebody sits there who has just sat down. Who has a coffee stays until
 * they have drunk it. Who works has a break then, unless too little of their time would
 * be left after it.
 */
const sitsUntil = (
  world: World,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
  random: number,
): Readonly<{ until: number; random: number }> => {
  const { lobby, worksHere } = config
  const latest = latestIn(world, guest, seat, now, config)
  // With a hangover they are only there for that.
  const { cup = guest.hungover && Math.floor(now) } = guest
  if (cup !== undefined && !guest.shift)
    return { until: Math.max(0, Math.min(cup, latest)), random }
  const lasts = guest.shift ? worksHere.works : lobby.lasts
  const drawn = numberIn(lasts, random)
  const until = Math.min(Math.floor(now) + drawn.value, latest)
  if (!guest.shift || guest.room === null)
    return { until: Math.max(0, until), random: drawn.random }
  const up = world.guestRooms[guest.room].guestDestination
  const away = 2 * minutesToWalk(seat.beside, up, config) + worksHere.breaks.to
  const isWorthIt = until + away + lobby.lasts.from <= latest
  return { until: isWorthIt ? until : latest, random: drawn.random }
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
    const drawn = sitsUntil(world, guest, seat, now, config, random)
    return {
      guest: { ...guest, busyUntil: drawn.until },
      random: drawn.random,
    }
  }
  if (now < busyUntil) return { guest, random }
  // To go on with their day from there, once they are back
  return {
    guest: withoutCup({
      ...{ ...others, plan: "goUp", doing: getUp("seat", "toBed") },
    }),
    random,
  }
}

/** Whether somebody has just lain down in their room for a break from work. */
const isOnBreak = (guest: Guest, now: number): boolean =>
  isWorkTime(guest, now) &&
  guest.doing === "reading" &&
  guest.busyUntil === undefined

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
    if (isOnBreak(guest, now)) {
      const drawn = numberIn(config.worksHere.breaks, random)
      const busyUntil = Math.floor(now) + drawn.value
      return { guest: { ...guest, busyUntil }, random: drawn.random }
    }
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
