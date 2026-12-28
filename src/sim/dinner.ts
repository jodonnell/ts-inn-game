import { MINUTES_PER_DAY, timeAfter, timeOf } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { paceOf } from "./hangovers"
import { canComeDown, freeSeats, freeSpots, latestIn } from "./routine"
import { seatWith, type Seat, type Seated } from "./seats"
import { replaced, shared } from "./shared"
import type { GameState, Guest } from "./state"
import { minutesToWalk } from "./ways"
import type { World } from "./world"

/*
 * A hot dinner in the lobby. All who are up and in come down for it, sit there together or
 * stand if no seat is left, and are happier for a day. When there is one these rules aren't
 * told: only an inn with a town around it has any, as food comes from there. See dinner.ts in
 * src/game/sim.
 */

/** What a dinner can be. */
export type Dish = "soup" | "usual" | "feast"
/** What a dinner is, whether it is on or over. */
export const dishOf = ({
  what = "usual",
}: NonNullable<GameState["dinner"]>): Dish => what

type Served = Pick<GameState, "step" | "dinner">
type Around = Parameters<typeof canComeDown>[0] & Served & Seated

const isOnAt = ({ dinner }: Pick<GameState, "dinner">, now: number) =>
  dinner !== undefined && now >= dinner.from && now < dinner.until

export const isDinnerOn = (state: Served, config: Config): boolean =>
  isOnAt(state, timeOf(state, config))

/** Dinner is on the table from now on. */
export const serveDinner = <T extends GameState>(
  state: T,
  config: Config,
  isFirst = false,
  what: Dish = "usual",
): T => {
  const from = Math.floor(timeOf(state, config))
  const until = from + config.dinner.lasts
  return {
    ...state,
    dinner: {
      ...{ from, until },
      ...(isFirst && { isFirst: true as const }),
      ...(what !== "usual" && { what }),
    },
  }
}

/** Whether they still think of the last one that they had, or of a feast. */
export const hasDined = ({
  dined,
  feasted,
}: Pick<Guest, "dined" | "feasted">): boolean =>
  dined !== undefined || feasted !== undefined

/** Whether somebody has a place in the lobby, and is there. */
const isDown = (world: World, { plan, seat }: Guest): boolean =>
  (plan === "sit" || plan === "stand") &&
  [...world.seats, ...(world.spots ?? [])].some(({ id }) => id === seat)

/** Whether somebody eats now. */
export const isAtDinner = (
  world: World,
  state: Served,
  guest: Guest,
  config: Config,
): boolean => isDinnerOn(state, config) && isDown(world, guest)

/**
 * By when somebody is to have got up from this seat who came down for dinner, or -Infinity
 * while there is none. They have the time for all of it, but for what else is due.
 */
export const latestAtDinner = (
  world: World,
  { dinner }: Pick<GameState, "dinner">,
  guest: Guest,
  seat: Seat,
  now: number,
  config: Config,
): number => {
  if (!dinner || guest.room === null || !isOnAt({ dinner }, now))
    return -Infinity
  const up = world.guestRooms[guest.room].guestDestination
  const pace = paceOf(guest, config)
  const back = minutesToWalk(world, seat.beside, up, config, pace)
  const begins = dinner.until + config.lobby.backBefore + back
  return latestIn(world, guest, seat, now, config, begins)
}

/**
 * Somebody who means to go out, but not before dinner is over, or not at all if little would be
 * left of it then.
 */
const goingLater = (
  guest: Guest,
  { until }: NonNullable<GameState["dinner"]>,
  { dinner, outings }: Config,
): Guest => {
  const { outing, ...stays } = guest
  const at = until + dinner.goesAfter
  if (!outing || outing.at >= at) return guest
  const lasts = outing.at + outing.lasts - at
  return lasts < outings.atLeast ? stays : { ...guest, outing: { at, lasts } }
}

/** Somebody who has ordered supper up to their room, and eats with the others instead. */
const withoutSupper = (
  guest: Guest,
  { until }: NonNullable<GameState["dinner"]>,
): Guest => {
  const { breakfast, ...others } = guest
  const isForThen =
    breakfast !== undefined &&
    Math.floor(breakfast.by / MINUTES_PER_DAY) ===
      Math.floor(until / MINUTES_PER_DAY)
  return isForThen ? others : guest
}

/** Somebody up in their room as they go down for it, if they can. */
const comeDown = (
  world: World,
  around: Around,
  who: Guest,
  now: number,
  config: Config,
): Guest => {
  const { room, plan, doing, dined = -Infinity } = who
  const isUp = plan === "stay" && (doing === "reading" || doing === "working")
  // Who waits for a towel or the like stays up there until they have it.
  if (who.wants) return who
  if (room === null || !isUp || dined >= around.dinner!.from) return who
  const guest = withoutSupper(
    goingLater(who, around.dinner!, config),
    around.dinner!,
  )
  if (!canComeDown(around, guest, now, config)) return who
  const [seat] = [
    ...freeSeats(world, around),
    ...freeSpots(world, around.guests),
  ]
  if (!seat) return who
  const pace = paceOf(guest, config)
  const there = minutesToWalk(world, guest.place, seat.beside, config, pace)
  const latest = latestAtDinner(world, around, guest, seat, now, config)
  if (now + there + config.dinner.atLeast > latest) return who
  return { ...headOut(guest, "goSit"), seat: seat.id }
}

/** Somebody in the lobby as they eat: they stay for it, also if they were about to go. */
const eat = (
  world: World,
  around: Around,
  who: Guest,
  now: number,
  config: Config,
): Guest => {
  const { dined = -Infinity, busyUntil } = who
  if (dined >= around.dinner!.from) return who
  const guest = goingLater(who, around.dinner!, config)
  const seat = seatWith(world, guest.seat)!
  const latest = Math.floor(
    latestAtDinner(world, around, guest, seat, now, config),
  )
  return {
    ...withDined(guest, around.dinner!, now),
    ...(busyUntil !== undefined && { busyUntil: Math.max(busyUntil, latest) }),
  }
}

/** Somebody who sits down to a dinner now, or has it brought to them. */
export const withDined = (
  guest: Guest,
  dinner: NonNullable<GameState["dinner"]>,
  now: number,
): Guest => {
  const { hadSoup: _, ...rest } = guest
  void _
  const dined = Math.floor(now)
  const dish = dishOf(dinner)
  return {
    ...{ ...rest, dined },
    ...(dish === "soup" && { hadSoup: true as const }),
    ...(dish === "feast" && { feasted: dined }),
  }
}

/** Somebody who has forgotten what is too long ago. */
const withForgotten = (guest: Guest, now: number, config: Config): Guest => {
  const { dined = Infinity, feasted = Infinity } = guest
  const { liftsFor, feastLiftsFor } = config.dinner
  const isLongAgo = now >= dined + liftsFor
  const isFeastOver = now >= feasted + feastLiftsFor
  if (!isLongAgo && !isFeastOver) return guest
  const { dined: _, hadSoup, feasted: __, ...rest } = guest
  void [_, __]
  return {
    ...rest,
    ...(!isLongAgo && dined < Infinity && { dined }),
    ...(!isLongAgo && hadSoup && { hadSoup }),
    ...(!isFeastOver && feasted < Infinity && { feasted }),
  }
}

/** The guests as they begin a step, some of them on their way down for dinner. */
export const stepDinner = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "guests"> => {
  const { guests, dinner } = state
  if (!dinner) return { guests }
  const now = timeAfter(state, config)
  const isOn = isOnAt(state, now)
  if (!isOn && !guests.some(hasDined)) return { guests }
  const stepOne = (around: Around, guest: Guest): Guest => {
    const forgotten = withForgotten(guest, now, config)
    if (forgotten !== guest) return forgotten
    if (!isOn) return guest
    return isDown(world, guest) && guest.room !== null
      ? eat(world, around, guest, now, config)
      : comeDown(world, around, guest, now, config)
  }
  const done = guests.reduce<Around>((around, guest) => {
    const next = stepOne(around, guest)
    return next === guest
      ? around
      : { ...around, guests: replaced(around.guests, guest, next) }
  }, state)
  return { guests: shared(guests, done.guests) }
}
