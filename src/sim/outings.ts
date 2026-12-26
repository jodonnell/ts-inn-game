import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  dayOf,
  minutesAt,
  playStepAt,
} from "./clock"
import { aheadBy } from "./clocksBack"
import type { Config } from "./config"
import { headOut } from "./days"
import { afterParty } from "./hangovers"
import { isKeptByMouse } from "./mice"
import { isStormedIn } from "./storm"
import { comingIn } from "./mud"
import { bedtimeOf } from "./meters"
import { isHereToParty, isWorkday, outingOn } from "./purposes"
import { numberIn } from "@/src/shared/sim/random"
import { shared } from "./shared"
import { isOutWithOther } from "./duet"
import { getTipsy } from "./singing"
import type { GameState, Guest, Outing } from "./state"
import { insideFrontDoor, minutesToWalk } from "./ways"
import type { World } from "./world"

/*
 * Guests who stay on may go out for a part of the day, or for the evening, as fits
 * what they are here for: see purposes.ts. They decide on it once for each day, as
 * they get up or as it begins. Who only rests goes for a walk instead, once a day, when
 * they want to get out: see routine.ts. They walk out of the front door and off along the
 * street, and come back that way, by day well before bed. In between they are kept
 * at the end of the street, where they went off, but nobody can see or meet them,
 * nor they anything.
 */

/** Whether a guest is out of the inn, and so nowhere to be seen. */
export const isOut = ({ plan }: Pick<Guest, "plan">): boolean => plan === "out"

/** Up to when somebody can come back, for them to be home well before bed. */
const latestBack = (guest: Guest, now: number, config: Config) =>
  isHereToParty(guest) || isOutWithOther(guest, now)
    ? Infinity
    : bedtimeOf(guest, config) - config.outings.homeBefore

/** When it is too late on a day to go out any more. */
const isTooLate = (guest: Guest, now: number, day: number, config: Config) =>
  !isOutWithOther(guest, now) &&
  (now >= day * MINUTES_PER_DAY + outingOn(guest, day, config).atLatest ||
    now + config.outings.atLeast > latestBack(guest, now, config))

/** About how many minutes it takes from a room to out of the front door. */
const minutesToStreet = (
  world: World,
  { room }: Guest,
  config: Config,
): number => {
  const door = insideFrontDoor(world)
  if (!door || room === null) return 0
  return minutesToWalk(
    world,
    world.guestRooms[room].guestDestination,
    door,
    config,
  )
}

/** Whether a day is one on which somebody can go out: neither their first nor last. */
const isFreeDay = (
  { cameOn, checksOut }: Guest,
  day: number,
  hasEvening = false,
) => day < checksOut && (day > cameOn || hasEvening)

/** Somebody whose work in the lobby is over for the day, or isn't to be. */
export const offWork = (guest: Guest): Guest => {
  if (!guest.shift) return guest
  const { shift: _, leavesMess: __, ...off } = guest
  void [_, __]
  return off
}

/** Somebody who has decided for a day, and goes nowhere on it. */
export const stayingIn = (guest: Guest, decided: number): Guest => {
  const { outing: _, walked: __, ...staying } = offWork(guest)
  void [_, __]
  return { ...staying, decided }
}

/**
 * Whether somebody in bed is to get up for work, in time to be out of the front
 * door as they should, and to read for a while first. Nobody is who has already
 * decided to stay in.
 */
export const hasToGetUp = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const day = dayOf(now, config)
  if (!guest.abed || guest.plan !== "stay" || !world.wayOut) return false
  if (!isFreeDay(guest, day) || !isWorkday(guest, day, config)) return false
  if (guest.decided === day && !guest.outing && !guest.shift) return false
  const { leaves, atLatest } = outingOn(guest, day, config)
  const takes = minutesToStreet(world, guest, config)
  const alarm =
    leaves.from - takes - config.byDay.readFirst.from - aheadBy(guest, config)
  const minute = minutesIntoDay(now, config)
  // The night after is of the same day, and they are to sleep then.
  return minute >= alarm && minute < atLatest
}

/**
 * Whether somebody who is up as a day begins goes to bed before they could go out
 * on it. They only decide on it once they have slept.
 */
export const isOffToBed = (
  guest: Guest,
  day: number,
  config: Config,
): boolean => {
  const { leaves } = outingOn(guest, day, config)
  const goes = day * MINUTES_PER_DAY + leaves.from
  return goes + config.outings.atLeast > latestBack(guest, goes, config)
}

/**
 * What a guest decides on for the day, by what they are here for. Nobody goes out
 * on the day they check out, and on the one they came only for the evening. Who only
 * rests decides on nothing yet.
 */
const decideOnOuting = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Readonly<{ outing?: Outing; random: number }> => {
  const today = dayOf(now, config)
  const midnight = today * MINUTES_PER_DAY
  const { leaves, until } = outingOn(guest, today, config)
  const takes = minutesToStreet(world, guest, config)
  // They read for a while first.
  const ready = Math.ceil(now) - midnight + config.byDay.readFirst.from + takes
  const early = aheadBy(guest, config)
  const from = Math.max(leaves.from - early, ready)
  const canGo =
    guest.plan === "stay" &&
    isFreeDay(guest, today, isHereToParty(guest)) &&
    !isTooLate(guest, midnight + from, today, config)
  if (!canGo || !until || !world.wayOut) return { random: drawnBefore }
  const to = Math.max(leaves.to - early, from + 1)
  const goes = numberIn({ from, to }, drawnBefore)
  const comes = numberIn(until, goes.random)
  const outing = {
    at: midnight + goes.value - takes,
    lasts: comes.value - early - goes.value,
  }
  return { outing, random: comes.random }
}

type Drawn = Readonly<{ guest: Guest; random: number }>

/**
 * Somebody who has decided on the day. Who works from the lobby is there when others
 * would be out, and is to leave their room as those do.
 */
export const withDayPlanned = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const today = dayOf(now, config)
  const { outing, random } = decideOnOuting(
    ...([world, guest, now, config, drawnBefore] as const),
  )
  const staying = stayingIn(guest, today)
  if (!outing) return { guest: staying, random }
  if (
    !guest.worksHere ||
    guest.room === null ||
    !isWorkday(guest, today, config)
  )
    return { guest: { ...staying, outing }, random }
  // They are in the lobby when others are out of the front door, a bit further on.
  const comes = outing.at + minutesToStreet(world, guest, config)
  const { guestDestination } = world.guestRooms[guest.room]
  const from =
    comes - minutesToWalk(world, guestDestination, world.desk, config)
  const shift = { from, until: comes + outing.lasts }
  return { guest: { ...staying, shift, leavesMess: true }, random }
}

/**
 * Whether somebody could go for a walk now: who only rests on a day that is theirs, at a
 * time for it, if they haven't been on one yet.
 */
export const canStroll = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
): boolean => {
  const day = dayOf(now, config)
  const { lasts, leaves } = outingOn(guest, day, config)
  const minute =
    minutesIntoDay(now, config) + minutesToStreet(world, guest, config)
  return (
    lasts !== undefined &&
    !guest.walked &&
    world.wayOut !== undefined &&
    isFreeDay(guest, day) &&
    minute >= leaves.from &&
    minute < leaves.to &&
    !isTooLate(guest, now, day, config)
  )
}

/** Somebody who sets off on their walk of the day. How long it takes is drawn. */
export const goForWalk = (
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const { lasts } = outingOn(guest, dayOf(now, config), config)
  if (!lasts) return { guest, random: drawnBefore }
  const drawn = numberIn(lasts, drawnBefore)
  const outing = { at: Math.floor(now), lasts: drawn.value }
  const goes = headOut({ ...guest, outing, walked: true }, "goOut")
  return { guest: goes, random: drawn.random }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "mice" | "innOwns" | "random" | "stormIn"
>

/** One who stays in, once it is time for them to go, if they still can. */
const setOut = (
  guest: Guest,
  around: Around,
  now: number,
  config: Config,
): Guest => {
  const { mice } = around
  const { outing } = guest
  if (!outing || now < outing.at) return guest
  const day = dayOf(now, config)
  if (isStormedIn(around, now) && !isWorkday(guest, day, config))
    return stayingIn(guest, day)
  if (isTooLate(guest, now, day, config)) return stayingIn(guest, day)
  // They have their sleep and their breakfast first, and see to a mouse in their room.
  // Nobody goes while theirs is to come either, as players could miss it then.
  if (guest.abed || guest.breakfast || isKeptByMouse(mice, guest)) {
    const { again } = config.outings
    const lasts = Math.max(0, outing.lasts - again)
    return { ...guest, outing: { at: outing.at + again, lasts } }
  }
  return headOut(guest, "goOut")
}

/** One who is out. In the rain they get wet, and leave a little mud as they come in. */
const comeHome = (
  inn: Pick<GameState, "innOwns" | "stormIn">,
  guest: Guest,
  step: number,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const still = { guest, random: drawnBefore }
  const { busyUntil, outing, ...back } = guest
  if (busyUntil === undefined) {
    const until = Math.floor(now) + (outing?.lasts ?? 0)
    const latest = latestBack(guest, now, config)
    const backBy = isOutWithOther(guest, now)
      ? guest.duet!.back
      : Math.max(0, Math.min(until, latest))
    return { ...still, guest: { ...back, busyUntil: backBy } }
  }
  if (now < busyUntil) return still
  // Two who come home together begin again for other reasons: see duet.ts.
  const party =
    guest.duet?.back === busyUntil
      ? { tipsy: { voice: "loudly" as const }, random: drawnBefore }
      : isHereToParty(guest)
        ? getTipsy(config, drawnBefore)
        : null
  const random = party?.random ?? drawnBefore
  const home: Guest = {
    ...{ ...back, plan: "comeBack", wet: false },
    ...(party && { ...afterParty(guest, now, config), tipsy: party.tipsy }),
  }
  return comingIn(inn, home, step, config, random)
}

/**
 * The guests after a step, some of them on their way out, or back from there, and
 * the random numbers after those drawn for the mud they bring in.
 */
export const stepOutings = (
  around: Around,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const { step: before, playFrom, guests } = around
  const step = playStepAt({ step: before + 1, playFrom })
  const now = minutesAt(step, config)
  let { random } = around
  const next = guests.map((guest) => {
    // Who is asleep somewhere in the inn comes back from there: see vanished.ts.
    if (guest.hides) return guest
    if (!isOut(guest))
      return guest.plan === "stay" ? setOut(guest, around, now, config) : guest
    const drawn = comeHome(around, guest, step, now, config, random)
    random = drawn.random
    return drawn.guest
  })
  return { guests: shared(guests, next), random }
}
