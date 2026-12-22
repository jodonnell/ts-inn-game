import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { afterParty } from "./hangovers"
import { isDripping, isUpForLeak } from "./leaks"
import { soaked } from "./mud"
import { bedtimeOf } from "./meters"
import { isHereToParty, isWorkday, outingOn } from "./purposes"
import { numberIn, randomBelow } from "./random"
import { shared } from "./shared"
import { getTipsy } from "./singing"
import type { GameState, Guest, Outing } from "./state"
import { stormStrengthAt } from "./storm"
import { insideFrontDoor } from "./ways"
import type { World } from "./world"

/*
 * Guests who stay on may go out for a part of the day, or for the evening, as fits
 * what they are here for: see purposes.ts. They decide on it once for each day, as
 * they get up or as it begins. They walk out of the front door and off along the
 * street, and come back that way, by day well before bed. In between they are kept
 * at the end of the street, where they went off, but nobody can see or meet them,
 * nor they anything.
 */

/** Whether a guest is out of the inn, and so nowhere to be seen. */
export const isOut = ({ plan }: Pick<Guest, "plan">): boolean => plan === "out"

/** Up to when somebody can come back, for them to be home well before bed. */
const latestBack = (guest: Guest, config: Config) =>
  isHereToParty(guest)
    ? Infinity
    : bedtimeOf(guest, config) - config.outings.homeBefore

/** When it is too late on a day to go out any more. */
const isTooLate = (guest: Guest, now: number, day: number, config: Config) =>
  now >= day * MINUTES_PER_DAY + outingOn(guest, day, config).atLatest ||
  now + config.outings.atLeast > latestBack(guest, config)

/**
 * About how many minutes it takes from a room to out of the front door: along
 * walls, as rooms and the hallway lie.
 */
const minutesToStreet = (
  world: World,
  { room }: Guest,
  config: Config,
): number => {
  const door = insideFrontDoor(world)
  if (!door || room === null) return 0
  const from = world.guestRooms[room].guestDestination
  const far = Math.abs(door.x - from.x) + Math.abs(door.y - from.y)
  const steps = config.riseSteps + far / config.guestSpeed
  return Math.ceil((steps * MINUTES_PER_DAY) / config.stepsPerDay)
}

/** Whether a day is one on which somebody can go out: neither their first nor last. */
const isFreeDay = (
  { cameOn, checksOut }: Guest,
  day: number,
  hasEvening = false,
) => day < checksOut && (day > cameOn || hasEvening)

/** Somebody who has decided for a day, and goes nowhere on it. */
export const stayingIn = (guest: Guest, decided: number): Guest => {
  const { outing: _, ...staying } = guest
  void _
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
  if (guest.decided === day && !guest.outing) return false
  const { leaves, atLatest } = outingOn(guest, day, config)
  const takes = minutesToStreet(world, guest, config)
  const alarm = leaves.from - takes - config.byDay.readFirst.from
  const minute = now - day * MINUTES_PER_DAY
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
  return goes + config.outings.atLeast > latestBack(guest, config)
}

/**
 * What a guest decides on for the day, by what they are here for. Nobody goes out
 * on the day they check out, and on the one they came only for the evening.
 */
export const decideOnOuting = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Readonly<{ outing?: Outing; random: number }> => {
  const today = dayOf(now, config)
  const midnight = today * MINUTES_PER_DAY
  const { percent, leaves, until, lasts } = outingOn(guest, today, config)
  const takes = minutesToStreet(world, guest, config)
  // They read for a while first.
  const ready = Math.ceil(now) - midnight + config.byDay.readFirst.from + takes
  const from = Math.max(leaves.from, ready)
  const canGo =
    guest.plan === "stay" &&
    isFreeDay(guest, today, isHereToParty(guest)) &&
    !isTooLate(guest, midnight + from, today, config)
  if (!canGo || !world.wayOut) return { random: drawnBefore }
  const chance = randomBelow(drawnBefore, 100)
  if (chance.value >= percent) return { random: chance.random }
  const to = Math.max(leaves.to, from + 1)
  const goes = numberIn({ from, to }, chance.random)
  const comes = numberIn(until ?? lasts, goes.random)
  const outing = {
    at: midnight + goes.value - takes,
    lasts: until ? comes.value - goes.value : comes.value,
  }
  return { outing, random: comes.random }
}

type Around = Pick<
  GameState,
  "step" | "playFrom" | "guests" | "leaks" | "random"
>

/** One who stays in, once it is time for them to go, if they still can. */
const setOut = (
  guest: Guest,
  { leaks }: Around,
  now: number,
  config: Config,
): Guest => {
  const { outing, room, doing } = guest
  if (!outing || now < outing.at) return guest
  const day = dayOf(now, config)
  if (isTooLate(guest, now, day, config)) return stayingIn(guest, day)
  // They have their sleep first, and stand by until a leak is fixed. Nobody goes
  // while theirs is to come either, as players could miss it then.
  const leak = room === null ? undefined : leaks[room]
  const isLeaking = leak === "notYet" || isUpForLeak(doing) || isDripping(leak)
  if (guest.abed || isLeaking) {
    const { again } = config.outings
    const isUntil = outingOn(guest, day, config).until !== undefined
    const lasts = isUntil ? Math.max(0, outing.lasts - again) : outing.lasts
    return { ...guest, outing: { at: outing.at + again, lasts } }
  }
  return headOut(guest, "goOut")
}

type Drawn = Readonly<{ guest: Guest; random: number }>

/** One who is out. In the rain they get wet, and leave a little mud as they come in. */
const comeHome = (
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
    const latest = latestBack(guest, config)
    const backBy = Math.max(0, Math.min(until, latest))
    return { ...still, guest: { ...back, busyUntil: backBy } }
  }
  if (now < busyUntil) return still
  const party = isHereToParty(guest) ? getTipsy(config, drawnBefore) : null
  const random = party?.random ?? drawnBefore
  const home: Guest = {
    ...{ ...back, plan: "comeBack", wet: false },
    ...(party && { ...afterParty(guest, now, config), tipsy: party.tipsy }),
  }
  if (stormStrengthAt(step, config) <= 0) return { guest: home, random }
  const rained = soaked(config, random)
  return { guest: { ...home, ...rained.soaked }, random: rained.random }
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
    if (!isOut(guest))
      return guest.plan === "stay" ? setOut(guest, around, now, config) : guest
    const drawn = comeHome(guest, step, now, config, random)
    random = drawn.random
    return drawn.guest
  })
  return { guests: shared(guests, next), random }
}
