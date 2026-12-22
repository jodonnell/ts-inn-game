import { isInBed } from "./beds"
import { stepsIn } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { randomBelow } from "./random"
import { hasRun } from "./running"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { roomAt, type Place, type World } from "./world"

/*
 * Guests who sleep can be woken by the noise that players make in their room, or
 * in its bathroom. They sit up and shout at whoever is there to get out, and lie
 * down again a while after everyone has.
 */

/** What makes noise, or keeps someone awake. */
type Around = Pick<GameState, "players" | "doors">

/** Whether a place is in a guest room, or in the bathroom of it. */
const isInSuite = (world: World, room: string, place: Place) => {
  const here = roomAt(world, place)
  return here === room || here === world.guestRooms[room].bathroom
}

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

const wake = ({ asleep: _, ...guest }: Guest, now: number): Guest => {
  void _
  const { woken = 0 } = guest
  const line = woken === 0 ? "getOut" : "getOutAgain"
  return { ...guest, sitsUp: 0, woken: woken + 1, ...shout(line, now) }
}

/** Someone who is awake in bed, after a step with a player there or with none. */
const stepAwake = (
  guest: Guest,
  isSomebodyThere: boolean,
  now: number,
  config: Config,
): Guest => {
  const { sitsUp = 0, says, ...rest } = guest
  if (isSomebodyThere) {
    const isDue = !says || now >= says.since + config.shoutEvery
    if (isDue) return { ...guest, sitsUp: 0, ...shout("stillThere", now) }
    return sitsUp === 0 ? guest : { ...guest, sitsUp: 0 }
  }
  return sitsUp + 1 < stepsIn(config.backToSleepMinutes, config)
    ? { ...guest, sitsUp: sitsUp + 1 }
    : { ...rest, asleep: true }
}

/**
 * The guests after what players did in a step: some of those asleep woken by it,
 * and those who had been woken a step further. Each who could be woken draws a
 * random number for it, and nobody else does.
 */
export const stepSleepers = (
  world: World,
  before: GameState,
  after: Around & Pick<GameState, "guests">,
  config: Config,
): Pick<GameState, "guests" | "random"> => {
  const now = before.step + 1
  let { random } = before
  const guests = after.guests.map((guest) => {
    if (!isInBed(guest)) return guest
    const room = roomAt(world, guest.place)
    if (!guest.asleep) {
      const isSomebodyThere = after.players.some(
        ({ place, away }) => !away && isInSuite(world, room, place),
      )
      return stepAwake(guest, isSomebodyThere, now, config)
    }
    const percent = noiseIn(world, before, after, room, config)
    if (percent === 0) return guest
    const drawn = randomBelow(random, 100)
    random = drawn.random
    return drawn.value < percent ? wake(guest, now) : guest
  })
  return { guests: shared(after.guests, guests), random }
}
