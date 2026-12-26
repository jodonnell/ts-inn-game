import { isKevin, isShoutedAtClock } from "./alarmClocks"
import { isAsleep, isInBed, isRising, isSleepwalking, isUpset } from "./beds"
import { isUpForBreakfast } from "./breakfast"
import { MINUTES_PER_DAY, dayOf, stepsIn, timeAfter, timeOf } from "./clock"
import { aheadBy } from "./clocksBack"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { hearsAtNight, missesAlarm } from "./earplugs"
import {
  isExpecting,
  isInSuite,
  isSomebodyIn,
  stillThereAfter,
  thanksFromBed,
  toldToGetOut,
} from "./intruding"
import { isRested, restingAt, tirednessAt } from "./meters"
import { hasToGetUp, isOffToBed, stayingIn, withDayPlanned } from "./outings"
import { isHereToParty } from "./purposes"
import { numberIn, randomBelow } from "@/src/shared/sim/random"
import { hasRun } from "./running"
import { shared } from "./shared"
import { isShoutedAtNoise } from "./singing"
import { draggingIn, hasBrokenBed, isJustGivenBed } from "./spareBed"
import { isStayingOn } from "./stays"
import type { GameState, Guest, Upset } from "./state"
import { hasUpgrade, type Equipped } from "./upgrades"
import { roomAt, type World } from "./world"
import { drawTrain } from "./train"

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
type Around = Pick<GameState, "players" | "doors" | "brokenBed">

/** How likely a door that is used in a room is to wake somebody there, in percent. */
const doorNoise = (state: Equipped, { noise, innShop }: Config): number =>
  hasUpgrade(state, "oiledHinges")
    ? Math.round((noise.door * (100 - innShop.oiledHinges.percentLess)) / 100)
    : noise.door

/** Whether a player has opened or shut a door of a room in a step. */
const isDoorUsedIn = (
  world: World,
  { doors: before }: Pick<GameState, "doors">,
  { doors: after }: Pick<GameState, "doors">,
  room: string,
): boolean => world.rooms[room].doors.some(({ id }) => before[id] !== after[id])

/**
 * How likely what players did in a step is to wake someone in a room, in percent:
 * by the loudest of it. So doors must be as they are before guests use them.
 */
const noiseIn = (
  world: World,
  before: Around & Equipped,
  after: Around,
  room: string,
  config: Config,
) => {
  const isDoorUsed = isDoorUsedIn(world, before, after, room)
  const isRunIn = after.players.some((player) => {
    const was = before.players.find(({ id }) => id === player.id)
    return was && hasRun(was, player) && isInSuite(world, room, player.place)
  })
  return Math.max(
    isDoorUsed ? doorNoise(before, config) : 0,
    isRunIn ? config.noise.runStep : 0,
  )
}

const shout = (line: LineId, since: number): Pick<Guest, "says"> => ({
  says: { line, since },
})

const wake = (guest: Guest, now: number, line: LineId): Guest => {
  const { woken = 0 } = guest
  return {
    ...guest,
    doing: { upset: 0 },
    woken: woken + 1,
    ...(guest.hungover && { wantedQuiet: true }),
    ...shout(line, now),
  }
}

/** Somebody woken by the door as what they asked for is brought or done, who sits up. */
const wakeThankful = (guest: Guest, now: number): Guest => ({
  ...{ ...guest, doing: { upset: 0 } },
  ...shout(thanksFromBed(guest), now),
})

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
    // Who was woken by a song, or the washer, or a clock has told nobody to get out yet.
    const line = then
      ? stillThereAfter(says?.line)
      : says &&
          (isShoutedAtNoise(says.line) ||
            isShoutedAtClock(says.line) ||
            says.line === "washerWakes")
        ? toldToGetOut(guest)
        : "stillThere"
    if (isDue)
      return { ...guest, doing: { ...doing, upset: 0 }, ...shout(line, now) }
    return upset === 0 ? guest : { ...guest, doing: { ...doing, upset: 0 } }
  }
  const minutes = guest.strangerCameIn
    ? config.wrongHook.staysUpMinutes
    : config.backToSleepMinutes
  return upset + 1 < stepsIn(minutes, config)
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
  if (guest.decided === dayOf(now, config))
    return { guest, random: drawnBefore }
  return withDayPlanned(world, guest, now, config, drawnBefore)
}

/** Whether somebody in their room has had their sleep, and needn't go to bed soon. */
const isUpForTheDay = (guest: Guest, now: number, config: Config): boolean =>
  guest.doing !== undefined &&
  !guest.abed &&
  restingAt(guest, now, config) === "reading" &&
  !isOffToBed(guest, dayOf(now, config), config)

/**
 * Whether somebody has come for the evening, and is to decide on it as soon as they have
 * moved in: who has booked a room to party from. Others who come in by day stay in.
 */
const goesOutAtOnce = (guest: Guest): boolean =>
  guest.booked !== undefined &&
  guest.decided === undefined &&
  isHereToParty(guest)

/**
 * When somebody goes down to check out on a day, drawn from the times that are far
 * enough from when others do: from all of them if there is no such time left. Who is
 * `early` goes by so many minutes sooner.
 */
const drawCheckOutAt = (
  guests: readonly Guest[],
  today: number,
  early: number,
  { checkOut }: Config,
  drawnBefore: number,
): Readonly<{ at: number; random: number }> => {
  const { from, to, apart } = checkOut
  const midnight = today * MINUTES_PER_DAY - early
  const all = Array.from(
    { length: to - from },
    (_, minute) => midnight + from + minute,
  )
  const free = all.filter((at) =>
    guests.every(
      ({ checkOutAt }) =>
        checkOutAt === undefined || Math.abs(at - checkOutAt) >= apart,
    ),
  )
  const times = free.length > 0 ? free : all
  const { value, random } = randomBelow(drawnBefore, times.length)
  return { at: times[value], random }
}

/**
 * Somebody who gets up for the day, once they are rested or their alarm goes off.
 * Only then do they decide whether they go out and when, or on their last day when
 * they check out. So past midnight nobody has who is still up. Who gets up before
 * the day begins decides on it as it does, unless they are off to bed. No night leaves them quite as rested as
 * another, but whoever is up gets through the day. Who has only just gone to bed
 * sleeps through the alarm for work, and stays in. With earplugs in, some miss any alarm:
 * see earplugs.ts.
 */
const getUp = (
  world: World,
  guest: Guest,
  { guests, innOwns }: Pick<GameState, "guests" | "innOwns">,
  now: number,
  config: Config,
  drawnBefore: number,
): Drawn => {
  const { abed, alarm } = guest
  // Who is up, with no alarm set, has nothing to get up for.
  if (!abed && alarm === undefined) return { guest, random: drawnBefore }
  const today = dayOf(now, config)
  const tiredness = tirednessAt(guest, now, config)
  const early = aheadBy(guest, config)
  const isForWork = hasToGetUp(world, guest, now, config)
  if (isForWork && tiredness >= config.tiredness.sleepsThrough)
    return { guest: stayingIn(guest, today), random: drawnBefore }
  const isRinging =
    (alarm !== undefined && isStayingOn(guest) && now >= alarm - early) ||
    isForWork
  const hasSlept = abed && isRested(guest, now + early, config)
  const isUpToEat = abed && isUpForBreakfast(guest, now, config)
  if (!isRinging && !hasSlept && !isUpToEat)
    return { guest, random: drawnBefore }
  const { abed: _, alarm: __, ...rest } = guest
  void [_, __]
  let random = drawnBefore
  const misses = missesAlarm({ innOwns }, config)
  if (isRinging && !hasSlept && isAsleep(guest) && misses > 0) {
    const drawn = randomBelow(random, 100)
    random = drawn.random
    if (drawn.value < misses)
      return {
        guest: isForWork ? stayingIn(guest, today) : { ...rest, abed },
        random,
      }
  }
  const left = numberIn(config.tiredness.sleptBadly, random)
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
  if (guest.trainAt !== undefined) {
    const goes = drawTrain(world, up, today, config, left.random)
    return { guest: { ...up, checkOutAt: goes.at }, random: goes.random }
  }
  const goes = drawCheckOutAt(guests, today, early, config, left.random)
  return { guest: { ...up, checkOutAt: goes.at }, random: goes.random }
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
  after: Around & Pick<GameState, "guests" | "ring">,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const now = before.step + 1
  const minutes = timeAfter(before, config)
  const minutesBefore = timeOf(before, config)
  const { innOwns } = before
  const isNextDay = dayOf(minutes, config) > dayOf(minutesBefore, config)
  let { random } = before
  /** When two get up in the same step, the second knows when the first goes down. */
  let known = after.guests
  const guests = after.guests.map((each, index) => {
    if (hasBrokenBed(after, each)) return each
    const isNewDay =
      (isNextDay || goesOutAtOnce(each)) && isUpForTheDay(each, minutes, config)
    const up = isNewDay
      ? withOuting(world, each, minutes, config, random)
      : getUp(world, each, { guests: known, innOwns }, minutes, config, random)
    random = up.random
    const { guest } = up
    if (guest !== each) known = known.with(index, guest)
    const { doing } = guest
    const resting = restingAt(guest, minutes, config)
    const room = roomAt(world, guest.place)
    if (isUpset(doing)) {
      const isExpected =
        guest.expects !== undefined ||
        ((doing.then !== undefined || guest.strangerCameIn === true) &&
          isExpecting(after, guest))
      const isSomebodyThere =
        !isExpected && isSomebodyIn(world, after.players, room)
      return calmDown(guest, doing, isSomebodyThere, now, resting, config)
    }
    if (!isInBed(guest) || isRising(doing) || isSleepwalking(doing))
      return guest
    if (doing !== resting) return { ...guest, doing: resting }
    if (doing === "reading") return guest
    if (isJustGivenBed(guest, now, config)) return guest
    const near = noiseIn(world, before, after, room, config)
    const dragged = draggingIn(world, before, after, room, config)
    const noise = Math.max(near, dragged)
    if (noise === 0 || isKevin(guest)) return guest
    const percent = hearsAtNight(before, noise, minutes, config)
    const drawn = randomBelow(random, 100)
    random = drawn.random
    if (drawn.value >= percent) return guest
    // Who runs about in there wakes them as ever.
    const isForThem =
      guest.expects !== undefined && isDoorUsedIn(world, before, after, room)
    if (isForThem) return wakeThankful(guest, now)
    const line = near > 0 ? toldToGetOut(guest) : "whatIsThatNoise"
    return wake(guest, now, line)
  })
  return { guests: shared(after.guests, guests), random }
}
