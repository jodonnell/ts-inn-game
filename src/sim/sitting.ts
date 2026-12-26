import { isRising, isUpset } from "./beds"
import { isBarSeat } from "./bar"
import { hasBeesAtHome } from "./bees"
import { isMachineFree, wantsCoffee, withoutCup } from "./coffee"
import { timeAfter } from "./clock"
import { chillyFor } from "./cold"
import type { Config } from "./config"
import { getUp, headOut } from "./days"
import { goForWalk } from "./outings"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import {
  hasTimeByFire,
  hasTimeFor,
  canComeDown,
  isFree,
  isWorkTime,
  latestByFire,
  latestIn,
  nextFor,
  type Around,
} from "./routine"
import { seatWith, type Seat } from "./seats"
import { shared, replaced } from "./shared"
import type { GameState, Guest } from "./state"
import { isReeking } from "./stench"
import { isStormedIn } from "./storm"
import { minutesToWalk } from "./ways"
import { roomAt, type World } from "./world"

/*
 * Guests who stay in by day come down now and then to sit in the lobby for a while,
 * and go back up. It is a break from what they do in their room by turns: see days.ts,
 * and routine.ts for when they take one. Their seat is theirs from when they set off
 * until they have got up from it. They are always back well before anything else they
 * are to do, so nothing comes due meanwhile.
 *
 * Those who work from the lobby do it there for most of a workday, with a break or
 * two up in their room. They go by the same rules, but as soon as it is time.
 *
 * Who wants a coffee goes down for that, and fetches it on the way: see coffee.ts.
 */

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
  // Those have rules of their own: see barVisits.ts.
  if (isBarSeat(world, seat.id))
    return canComeDown(around, guest, now, config)
      ? { ...headOut(guest, "goSit"), seat: seat.id }
      : withoutSeat(guest)
  // With the hiccups they go down however late it is: see hiccups.ts.
  if (guest.hiccups) return { ...headOut(guest, "goSit"), seat: seat.id }
  if (isReeking(around, roomAt(world, world.desk))) return withoutSeat(guest)
  if (!isFree(around, guest, now, config)) return withoutSeat(guest)
  const isForCoffee =
    wantsCoffee(world, guest, now, config) &&
    isMachineFree(world, around, guest, now, config) &&
    hasTimeFor(world, guest, seat, now, config, true)
  // With a hangover they go for nothing else.
  const isForSeat =
    !isForCoffee &&
    !guest.hungover &&
    (hasTimeFor(world, guest, seat, now, config) ||
      hasTimeByFire(world, around, guest, seat, now, config))
  return isForCoffee || isForSeat
    ? { ...headOut(guest, isForCoffee ? "getCoffee" : "goSit"), seat: seat.id }
    : withoutSeat(guest)
}

/**
 * Somebody in their room, who may go down or out of it next: see routine.ts. To which
 * seat is only drawn if they go.
 */
const goOn = (
  world: World,
  around: Around,
  guest: Guest,
  now: number,
  config: Config,
  random: number,
): Drawn => {
  const next = nextFor(world, around, guest, now, config)
  if (next.does === "goesOut") return goForWalk(guest, now, config, random)
  if (next.does !== "comesDown") return { guest, random }
  if (isReeking(around, roomAt(world, world.desk))) return { guest, random }
  const drawn = randomBelow(random, next.seats.length)
  const seat = next.seats[drawn.value]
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
  around: Around,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
  random: number,
): Readonly<{ until: number; random: number }> => {
  const { lobby, worksHere } = config
  const byFire = latestByFire(world, around, guest, seat, now, config)
  if (byFire >= now) return { until: byFire, random }
  const latest = latestIn(world, guest, seat, now, config)
  // With a hangover they are only there for that.
  const { cup = guest.hungover && Math.floor(now) } = guest
  if (cup !== undefined && !guest.shift)
    return { until: Math.max(0, Math.min(cup, latest)), random }
  const usual = isStormedIn(around, now) ? config.stormIn.lasts : lobby.lasts
  const lasts = guest.shift ? worksHere.works : usual
  const drawn = numberIn(lasts, random)
  const until = Math.min(Math.floor(now) + drawn.value, latest)
  if (!guest.shift || guest.room === null)
    return { until: Math.max(0, until), random: drawn.random }
  const up = world.guestRooms[guest.room].guestDestination
  const away =
    2 * minutesToWalk(world, seat.beside, up, config) + worksHere.breaks.to
  const isWorthIt = until + away + lobby.lasts.from <= latest
  return { until: isWorthIt ? until : latest, random: drawn.random }
}

/** Somebody who sits there, until it is time to go back up. */
const sitOn = (
  world: World,
  around: Around,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
  random: number,
): Drawn => {
  const { busyUntil, ...others } = guest
  if (busyUntil === undefined) {
    const drawn = sitsUntil(world, around, guest, seat, now, config, random)
    return {
      guest: { ...guest, busyUntil: drawn.until },
      random: drawn.random,
    }
  }
  // Nor while there are bees in their room. See hiccups.ts for how long they stay with those.
  const chilly = chillyFor(around, config) ?? -1
  const isTooCold = !guest.shift && chilly >= config.troubles.cold.leaveAfter
  const isBusy = now < busyUntil && !isTooCold
  if (isBusy || guest.hiccups || hasBeesAtHome(world, around, guest))
    return { guest, random }
  if (guest.plan === "stand") {
    const up = withoutCup(withoutSeat(others))
    return { guest: { ...up, plan: "goUp", doing: "toBed" }, random }
  }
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
  const now = timeAfter({ step, playFrom }, config)
  const stepOne = (around: Around, guest: Guest): Drawn => {
    const { random } = around
    const seat = seatWith(world, guest.seat)
    // Who waits for a room has rules of their own: see earlyGuest.ts.
    if (guest.room === null || isRising(guest.doing)) return { guest, random }
    // Who has no room to go up to stays: see stormIn.ts.
    if (guest.shelters) return { guest, random }
    if (guest.plan === "sit" && isBarSeat(world, guest.seat))
      return { guest, random }
    if ((guest.plan === "sit" || guest.plan === "stand") && seat)
      return sitOn(world, around, guest, seat, now, config, random)
    if (guest.plan !== "stay") return { guest, random }
    if (isOnBreak(guest, now)) {
      const drawn = numberIn(config.worksHere.breaks, random)
      const busyUntil = Math.floor(now) + drawn.value
      return { guest: { ...guest, busyUntil }, random: drawn.random }
    }
    return seat
      ? { guest: setOff(world, around, guest, seat, now, config), random }
      : goOn(world, around, guest, now, config, random)
  }
  const { guests, random } = state.guests.reduce<Around>((around, guest) => {
    const next = stepOne(around, guest)
    if (next.guest === guest && next.random === around.random) return around
    return {
      ...around,
      random: next.random,
      guests: replaced(around.guests, guest, next.guest),
    }
  }, state)
  return { guests: shared(state.guests, guests), random }
}
