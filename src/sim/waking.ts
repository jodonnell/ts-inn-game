import { isInBed, isRising, isUpset } from "./beds"
import { dayOf, MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import {
  isBringing,
  isInSuite,
  stillThereAfter,
  toldToGetOut,
} from "./intruding"
import { isRested, restingAt, tirednessAt } from "./meters"
import { decideOnOuting, hasToGetUp, isOffToBed, stayingIn } from "./outings"
import { numberIn, randomBelow } from "./random"
import { hasRun } from "./running"
import { shared } from "./shared"
import { isShoutedAtSong } from "./singing"
import { isStayingOn } from "./stays"
import type { GameState, Guest, Upset } from "./state"
import { roomAt, type World } from "./world"

/*
 * Guests sleep once they are tired enough, and wake by themselves once they are
 * rested, or by an alarm: see meters.ts. What they do in between is in days.ts.
 *
 * Who sleeps can also be woken by the noise that players make in their room, or
 * in its bathroom. They sit up and shout at whoever is there to get out. A while
 * after everyone has, they sleep again, or stay up if they are nearly rested.
 * Those who were awake as somebody walked in on them, see intruding.ts, calm down
 * here as well.
 */

/** What makes noise, or keeps someone awake. */
type Around = Pick<GameState, "players" | "doors">

/**
 * How likely what players did in a step is to wake someone in a room, in percent:
 * by the loudest of it. So doors must be as they are before guests use them.
 */
const noiseIn = (
  world: World,
  before: Around,
  after: Around,
  room: string,
  { noise }: Config,
) => {
  const isDoorUsed = world.rooms[room].doors.some(
    ({ id }) => before.doors[id] !== after.doors[id],
  )
  const isRunIn = after.players.some((player) => {
    const was = before.players.find(({ id }) => id === player.id)
    return was && hasRun(was, player) && isInSuite(world, room, player.place)
  })
  return Math.max(isDoorUsed ? noise.door : 0, isRunIn ? noise.runStep : 0)
}

const shout = (line: LineId, since: number): Pick<Guest, "says"> => ({
  says: { line, since },
})

const wake = (guest: Guest, now: number): Guest => {
  const { woken = 0 } = guest
  return {
    ...guest,
    doing: { upset: 0 },
    woken: woken + 1,
    ...(guest.hungover && { wantedQuiet: true }),
    ...shout(toldToGetOut(guest), now),
  }
}

/** Someone who is upset, after a step with a player there or with none. */
const calmDown = (
  guest: Guest,
  doing: Upset,
  isSomebodyThere: boolean,
  now: number,
  /** What someone who was woken does once they are calm. */
  resting: "sleeping" | "reading",
  config: Config,
): Guest => {
  const { says, ...rest } = guest
  const { upset, then } = doing
  if (isSomebodyThere) {
    const isDue = !says || now >= says.since + config.shoutEvery
    // Who was woken by a song has told nobody to get out yet.
    const line = then
      ? stillThereAfter(says?.line)
      : says && isShoutedAtSong(says.line)
        ? toldToGetOut(guest)
        : "stillThere"
    if (isDue)
      return { ...guest, doing: { ...doing, upset: 0 }, ...shout(line, now) }
    return upset === 0 ? guest : { ...guest, doing: { ...doing, upset: 0 } }
  }
  return upset + 1 < stepsIn(config.backToSleepMinutes, config)
    ? { ...guest, doing: { ...doing, upset: upset + 1 } }
    : { ...rest, doing: then ?? resting }
}

type Drawn = Readonly<{ guest: Guest; random: number }>

/**
 * Somebody who has decided whether they go out on a day, and when. Who already had,
 * and then slept some more, keeps to it.
 */
const withOuting = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const decided = dayOf(now, config)
  if (guest.decided === decided) return { guest, random: drawnBefore }
  const { outing, random } = decideOnOuting(
    ...([world, guest, now, config, drawnBefore] as const),
  )
  const staying = stayingIn(guest, decided)
  return { guest: outing ? { ...staying, outing } : staying, random }
}

/** Whether somebody in their room has had their sleep, and needn't go to bed soon. */
const isUpForTheDay = (guest: Guest, now: number, config: Config): boolean =>
  guest.doing !== undefined &&
  !guest.abed &&
  restingAt(guest, now, config) === "reading" &&
  !isOffToBed(guest, dayOf(now, config), config)

/**
 * Somebody who gets up for the day, once they are rested or their alarm goes off.
 * Only then do they decide whether they go out and when, or on their last day when
 * they check out. So past midnight nobody has who is still up. Who gets up before
 * the day begins decides on it as it does, unless they are off to bed. No night leaves them quite as rested as
 * another, but whoever is up gets through the day. Who has only just gone to bed
 * sleeps through the alarm for work, and stays in.
 */
const getUp = (
  world: World,
  guest: Guest,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const { abed, alarm, ...rest } = guest
  const today = dayOf(now, config)
  const tiredness = tirednessAt(guest, now, config)
  const isForWork = hasToGetUp(world, guest, now, config)
  if (isForWork && tiredness >= config.tiredness.sleepsThrough)
    return { guest: stayingIn(guest, today), random: drawnBefore }
  const isDue =
    (alarm !== undefined && isStayingOn(guest) && now >= alarm) || isForWork
  if (!isDue && !(abed && isRested(guest, now, config)))
    return { guest, random: drawnBefore }
  const left = numberIn(config.tiredness.sleptBadly, drawnBefore)
  const level = tiredness + left.value
  const isForLater = alarm !== undefined && dayOf(alarm, config) > today
  const up: Guest = {
    ...{ ...rest, ...(isForLater && { alarm }) },
    tired: {
      ...{ ...guest.tired, isFalling: false, at: Math.floor(now) },
      level: Math.min(level, config.tiredness.full),
    },
  }
  if (today < guest.checksOut) {
    return withOuting(world, up, now, config, left.random)
  }
  const goes = numberIn(config.checkOut, left.random)
  const checkOutAt = today * MINUTES_PER_DAY + goes.value
  return { guest: { ...up, checkOutAt }, random: goes.random }
}

/**
 * The guests after what players did in a step: some of those asleep woken by it,
 * those who are upset a step further, and the others asleep or awake by how
 * tired they are. Each who could be woken draws a random number for it, and each
 * who gets up for the day draws some for that. Nobody else draws any.
 */
export const stepSleepers = (
  world: World,
  before: GameState,
  after: Around & Pick<GameState, "guests" | "towels">,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const now = before.step + 1
  const minutes = minutesAt(playStepAt({ ...before, step: now }), config)
  const minutesBefore = minutesAt(playStepAt(before), config)
  let { random } = before
  const guests = after.guests.map((each) => {
    const isNewDay =
      dayOf(minutes, config) > dayOf(minutesBefore, config) &&
      isUpForTheDay(each, minutes, config)
    const up = isNewDay
      ? withOuting(world, each, minutes, config, random)
      : getUp(world, each, minutes, config, random)
    random = up.random
    const { guest } = up
    const { doing } = guest
    const resting = restingAt(guest, minutes, config)
    const room = roomAt(world, guest.place)
    if (isUpset(doing)) {
      const isSomebodyThere = after.players.some(
        (player) =>
          !player.away &&
          isInSuite(world, room, player.place) &&
          !(doing.then && isBringing(after, player, guest)),
      )
      return calmDown(guest, doing, isSomebodyThere, now, resting, config)
    }
    if (!isInBed(guest) || isRising(doing)) return guest
    if (doing !== resting) return { ...guest, doing: resting }
    if (doing === "reading") return guest
    const percent = noiseIn(world, before, after, room, config)
    if (percent === 0) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent ? wake(guest, now) : guest
  })
  return { guests: shared(after.guests, guests), random }
}
