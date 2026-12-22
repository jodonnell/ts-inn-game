import { MINUTES_PER_DAY, minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import { headOut } from "./days"
import { isDripping, isUpForLeak } from "./leaks"
import { dayOf, timeIn } from "./nights"
import { randomBelow } from "./random"
import { shared } from "./shared"
import type { GameState, Guest, Night, Outing } from "./state"
import { stormStrengthAt } from "./storm"
import type { World } from "./world"

/*
 * Guests who stay on may go out for a part of the day. As they wake they decide
 * on it, and when. They walk out of the front door and off along the street, and
 * come back that way, well before bed. In between they are kept at the end of the
 * street, where they went off, but nobody can see or meet them, nor they anything.
 */

/** Whether a guest is out of the inn, and so nowhere to be seen. */
export const isOut = ({ plan }: Pick<Guest, "plan">): boolean => plan === "out"

/** Up to when somebody who sleeps through this night can come back. */
const latestBack = ({ from }: Night, { outings }: Config) =>
  from - outings.homeBefore

/**
 * What a guest who has just woken decides on. Nobody goes out on the day they
 * came or check out, nor once it is too late in the morning.
 */
export const decideOnOuting = (
  world: World,
  { plan, cameOn, checksOut }: Guest,
  now: number,
  { outings, byDay }: Config,
  drawnBefore: number,
): Readonly<{ outing?: Outing; random: number }> => {
  const today = dayOf(now)
  const midnight = today * MINUTES_PER_DAY
  const { percent, leave, lasts } = outings
  // They read for a while first.
  const from = Math.max(
    leave.from,
    Math.ceil(now) - midnight + byDay.readFirst.from,
  )
  const canGo =
    plan === "stay" && today > cameOn && today < checksOut && from < leave.to
  if (!canGo || !world.wayOut) return { random: drawnBefore }
  const chance = randomBelow(drawnBefore, 100)
  if (chance.value >= percent) return { random: chance.random }
  const goes = timeIn({ from, to: leave.to }, chance.random)
  const kind = randomBelow(goes.random, lasts.length)
  const long = timeIn(lasts[kind.value], kind.random)
  const outing = { at: midnight + goes.time, lasts: long.time }
  return { outing, random: long.random }
}

type Around = Pick<GameState, "step" | "playFrom" | "guests" | "leaks">

/** One who stays in, once it is time for them to go, if they still can. */
const setOut = (
  guest: Guest,
  { leaks }: Around,
  now: number,
  config: Config,
): Guest => {
  const { outing, room, doing } = guest
  if (!outing || now < outing.at) return guest
  const leak = room === null ? undefined : leaks[room]
  const least = Math.min(...config.outings.lasts.map(({ from }) => from))
  const isTooLate = now + least > latestBack(guest.night, config)
  // Nobody goes while their leak is to come, as players could miss it then.
  if (isTooLate || leak === "notYet") {
    const { outing: _, ...staying } = guest
    void _
    return staying
  }
  // They stand by until a leak is fixed.
  const isNeeded = isUpForLeak(doing) || isDripping(leak)
  return isNeeded ? guest : headOut(guest, "goOut")
}

/** One who is out. In the rain they get wet, and leave a little mud as they come in. */
const comeHome = (
  guest: Guest,
  step: number,
  now: number,
  config: Config,
): Guest => {
  const { busyUntil, outing, ...back } = guest
  if (busyUntil === undefined) {
    const until = Math.floor(now) + (outing?.lasts ?? 0)
    const latest = latestBack(guest.night, config)
    return { ...back, busyUntil: Math.max(0, Math.min(until, latest)) }
  }
  if (now < busyUntil) return guest
  const isRaining = stormStrengthAt(step, config) > 0
  return {
    ...{ ...back, plan: "comeBack", wet: isRaining },
    ...(isRaining && { mudLeft: config.outings.mudPatches }),
  }
}

/** The guests after a step, some of them on their way out, or back from there. */
export const stepOutings = (
  around: Around,
  config: Config,
): GameState["guests"] => {
  const { step: before, playFrom, guests } = around
  const step = playStepAt({ step: before + 1, playFrom })
  const now = minutesAt(step, config)
  return shared(
    guests,
    guests.map((guest) => {
      if (isOut(guest)) return comeHome(guest, step, now, config)
      return guest.plan === "stay" ? setOut(guest, around, now, config) : guest
    }),
  )
}
