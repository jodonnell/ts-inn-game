import {
  clockSpots,
  isKevin,
  PRAISES_OF_CLOCKS,
  ringingClocks,
  turnedOff,
  WOKEN_BY_CLOCK,
} from "./alarmClocks"
import { isAsleep } from "./beds"
import { isNight } from "./bedtime"
import { dayOf, MINUTES_PER_DAY, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { isSomebodyIn, toldToGetOut } from "./intruding"
import { hearsAtNight } from "./earplugs"
import { deal, numberIn, randomBelow } from "@/src/shared/sim/random"
import { distanceSquared } from "./reach"
import { shared } from "./shared"
import { isSaidBy } from "./speech"
import type { AlarmClock, Clocks, GameState, Guest } from "./state"
import { isStayingOn } from "./stays"
import { allStayIn, withNamed } from "./tryOut"
import { isInStreet, middleOf, type Rect, type World } from "./world"

/*
 * Kevin Strand sells alarm clocks, and has eleven samples with him: see alarmClocks.ts for
 * where they stand. Once he has settled in, each is set to an hour of its own, in the
 * evening or early in the morning, while players are up. One that goes off rings until a
 * player presses beside it, or it has run down. After a while it wakes who sleeps near it,
 * and as it runs down, all near it who are up have had enough of it too. He himself sleeps
 * through all of them, and is proud of each.
 *
 * As he leaves he takes them with him, but for one that he has forgotten to mention.
 */

/** The clocks, each set to an hour, for somebody who has just settled in. */
const setFor = (
  world: World,
  { id, room }: Guest & { room: string },
  now: number,
  drawnBefore: number,
  config: Config,
): Readonly<{ clocks: Clocks; random: number }> => {
  const { hours } = config.troubles.alarms
  const day = dayOf(now, config)
  const midnight = day * MINUTES_PER_DAY
  const last = clockSpots(world, room, config).length - 1
  // Any of the others can be the next. The last hour is for the one that stays.
  const others = Array.from({ length: last }, (_, i) => i)
  const { dealt, random: afterDeal } = deal(others, last, drawnBefore)
  let random = afterDeal
  const at = [...dealt, last].map((clock, i) => {
    const drawn = numberIn(hours[i], random)
    random = drawn.random
    return { clock, at: midnight + drawn.value }
  })
  const all = at
    .toSorted((one, other) => one.clock - other.clock)
    .map(({ at }): AlarmClock => (at <= now ? { at, off: true } : { at }))
  return { clocks: { by: id, room, day, all }, random }
}

/** What each clock does by the end of a step. */
const stepClock = (
  clock: AlarmClock,
  { step }: Pick<GameState, "step">,
  now: number,
  canRing: boolean,
  config: Config,
): AlarmClock => {
  const { at, rings, off } = clock
  if (off) return clock
  if (rings !== undefined) {
    const lasts = stepsIn(config.troubles.alarms.ringsFor, config)
    return !canRing || step >= rings + lasts ? turnedOff(clock) : clock
  }
  if (now < at) return clock
  return canRing ? { at, rings: step } : turnedOff(clock)
}

type Around = Pick<
  GameState,
  | ("step" | "playFrom" | "players" | "guests" | "troubles" | "clocks")
  | "innOwns"
>

/** The clocks that there are at the end of a step, before anybody hears them. */
const clocksAfter = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "clocks" | "troubles"> => {
  const { guests, troubles, clocks } = state
  const now = timeOf(state, config)
  const kevin = guests.find(
    (guest): guest is Guest & { room: string } =>
      isKevin(guest) && guest.room !== null,
  )
  const isNew =
    kevin?.plan === "stay" &&
    kevin.doing !== undefined &&
    kevin.id !== clocks?.by
  if (isNew) {
    const set = setFor(world, kevin, now, troubles.random, config)
    return {
      clocks: set.clocks,
      troubles: { ...troubles, random: set.random },
    }
  }
  if (!clocks) return { clocks, troubles }
  if (dayOf(now, config) > clocks.day + 1) return { clocks: null, troubles }
  const isHere = guests.some(
    ({ id, plan }) => id === clocks.by && plan !== "leave",
  )
  const canRing = !isNight(state)
  const last = clocks.all.length - 1
  const all = clocks.all.map((clock, i) =>
    isHere || i === last
      ? stepClock(clock, state, now, canRing, config)
      : clock.off
        ? clock
        : turnedOff(clock),
  )
  const next = shared(clocks.all, all)
  if (next === clocks.all && (isHere || clocks.hasLeft))
    return { clocks, troubles }
  return {
    clocks: { ...clocks, all: next, ...(!isHere && { hasLeft: true }) },
    troubles,
  }
}

/** Somebody who was asleep, and sits up and shouts. */
const wakeUp = (
  guest: Guest,
  isSomebodyThere: boolean,
  step: number,
): Guest => ({
  ...{ ...guest, doing: { upset: 0 }, heardAlarm: true },
  ...(guest.hungover && { wantedQuiet: true }),
  says: {
    line: isSomebodyThere
      ? toldToGetOut(guest)
      : WOKEN_BY_CLOCK[step % WOKEN_BY_CLOCK.length],
    since: step,
  },
})

/** Kevin, who says something of one that has just gone off, if he is up in his room. */
const praise = (guest: Guest, step: number, config: Config): Guest => {
  const { plan, doing, says } = guest
  const isFree = !says || isSaidBy(says, step, config)
  if (plan !== "stay" || !isFree) return guest
  if (doing !== "reading" && doing !== "working") return guest
  const line = PRAISES_OF_CLOCKS[step % PRAISES_OF_CLOCKS.length]
  return { ...guest, says: { line, since: step } }
}

/**
 * The clocks at the end of a step, and the guests who hear them. Their hours are drawn
 * with the random numbers of what goes wrong.
 */
export const stepAlarms = (
  world: World,
  state: Around,
  config: Config,
): Pick<GameState, "clocks" | "guests" | "troubles"> => {
  const { step, players, guests } = state
  if (!state.clocks && !guests.some(isKevin))
    return { clocks: null, guests, troubles: state.troubles }
  const { wakesAfter, wakesWithin, ringsFor } = config.troubles.alarms
  const { clocks, troubles } = clocksAfter(world, state, config)
  const ringing = ringingClocks(world, { clocks }, config)
  const isOn = (steps: number) =>
    ringing.filter((r) => step === r.since + steps)
  const goesOff = isOn(0).length > 0
  const wakes = isOn(stepsIn(wakesAfter, config))
  // Just before it has run down
  const wearsOut = isOn(stepsIn(ringsFor, config) - 1)
  const isNear = ({ place }: Guest, all: readonly Rect[]) =>
    all.some(
      (spot) =>
        distanceSquared(place, middleOf(spot)) <=
        (wakesWithin * config.unitsPerTile) ** 2,
    )
  // With earplugs in, only some hear one at night: see earplugs.ts.
  const percent = hearsAtNight(state, 100, timeOf(state, config), config)
  let { random } = troubles
  const isWoken = () => {
    if (percent >= 100) return true
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent
  }
  const heard = guests.map((guest) => {
    const { room, plan } = guest
    if (isKevin(guest)) return goesOff ? praise(guest, step, config) : guest
    if (room === null || plan === "leave" || isInStreet(world, guest.place))
      return guest
    if (isAsleep(guest))
      return isNear(guest, wakes) && isWoken()
        ? wakeUp(guest, isSomebodyIn(world, players, room), step)
        : guest
    // Who has only just got a room may give it up yet, and has nothing to tell of it then.
    const hasSettled =
      isStayingOn(guest) || plan === "bringKey" || plan === "checkOut"
    return hasSettled && !guest.heardAlarm && isNear(guest, wearsOut)
      ? { ...guest, heardAlarm: true as const }
      : guest
  })
  return {
    clocks,
    troubles: random === troubles.random ? troubles : { ...troubles, random },
    guests: shared(guests, heard),
  }
}

/** An inn to try them out in, in which somebody who has a room already is him. */
export const settleKevin = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const inn = allStayIn(world, state, config)
  const [first] = inn.guests
  return first ? withNamed(inn, first.id, "kevin", config) : inn
}
