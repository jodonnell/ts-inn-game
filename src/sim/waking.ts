import { isInBed, isRising, isUpset } from "./beds"
import { MINUTES_PER_DAY, minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isBringing, isInSuite, stillThereAfter } from "./intruding"
import { dayOf, nextNight, restingAt, timeIn } from "./nights"
import { decideOnOuting } from "./outings"
import { randomBelow } from "./random"
import { hasRun } from "./running"
import { shared } from "./shared"
import { isStayingOn } from "./stays"
import type { GameState, Guest, Upset } from "./state"
import { roomAt, type World } from "./world"

/*
 * Guests wake by themselves in the morning, and sleep again at night: see
 * nights.ts. What they do in between is in days.ts.
 *
 * Who sleeps can also be woken by the noise that players make in their room, or
 * in its bathroom. They sit up and shout at whoever is there to get out. A while
 * after everyone has, they do again what they would at that hour. Those who were
 * awake as somebody walked in on them, see intruding.ts, calm down here as well.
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
  const line = woken === 0 ? "getOut" : "getOutAgain"
  return {
    ...guest,
    doing: { upset: 0 },
    woken: woken + 1,
    ...shout(line, now),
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
    const line = then ? stillThereAfter(says?.line) : "stillThere"
    if (isDue)
      return { ...guest, doing: { ...doing, upset: 0 }, ...shout(line, now) }
    return upset === 0 ? guest : { ...guest, doing: { ...doing, upset: 0 } }
  }
  return upset + 1 < stepsIn(config.backToSleepMinutes, config)
    ? { ...guest, doing: { ...doing, upset: upset + 1 } }
    : { ...rest, doing: then ?? resting }
}

/**
 * The guests after what players did in a step: some of those asleep woken by it,
 * those who are upset a step further, and the others asleep or awake as it
 * is their time to be. Each who could be woken draws a random number for it, and
 * each whose night is over draws when their next one is, and whether they go out
 * and when, or on their last day when they check out. Nobody else draws any.
 */
export const stepSleepers = (
  world: World,
  before: GameState,
  after: Around & Pick<GameState, "guests" | "towels">,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const now = before.step + 1
  const minutes = minutesAt(playStepAt({ ...before, step: now }), config)
  let { random } = before
  const wakeInTime = (guest: Guest): Guest => {
    if (minutes < guest.night.until) return guest
    const next = nextNight(minutes, guest.checksOut, config, random)
    random = next.random
    const woken = { ...guest, night: next.night }
    if (!isStayingOn(guest)) return woken
    if (dayOf(minutes) < guest.checksOut) {
      const decided = decideOnOuting(world, guest, minutes, config, random)
      random = decided.random
      return decided.outing ? { ...woken, outing: decided.outing } : woken
    }
    const goes = timeIn(config.checkOut, random)
    random = goes.random
    const checkOutAt = dayOf(minutes) * MINUTES_PER_DAY + goes.time
    return { ...woken, checkOutAt }
  }
  const guests = after.guests.map((each) => {
    const guest = wakeInTime(each)
    const { doing } = guest
    const resting = restingAt(guest, minutes)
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
