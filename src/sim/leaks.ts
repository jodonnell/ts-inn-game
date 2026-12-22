import { beforeUpset, isAtDesk, isInBed, isRising } from "./beds"
import { minutesAt, playStepAt, stepsIn } from "./clock"
import type { Config } from "./config"
import { isLeftUndone } from "./faults"
import { dayOf } from "./nights"
import { shared } from "./shared"
import type { Doing, GameState, Guest, LeakState } from "./state"
import { isSaidBy } from "./talking"
import { roomAt, type Leak, type Place, type World } from "./world"

/*
 * A leak in the ceiling of a guest room, once in a game. It begins as a player
 * is about to go into another room, which isn't ready, to make it up. The guest
 * is up by then, unseen behind their door. They open it and shout about it, or go
 * back to bed until the next time if the player turns back before that. Once
 * somebody comes in they go back in too, and stand by until it is fixed: a job
 * like any other. Then they go on with their day.
 */

/** Whether it drips now. */
export const isDripping = (
  leak: LeakState | undefined,
): leak is Exclude<LeakState, string> => typeof leak === "object"

/** Whether a guest is up because their room leaks, or is about to. */
export const isUpForLeak = (doing: Doing | undefined): boolean =>
  isRising(doing)
    ? doing.then === "toDoor"
    : doing === "toDoor" || doing === "atDoor" || doing === "standsBy"

/** The door by which a guest room is entered from the hallway. */
export const doorOf = ({ rooms, guestRooms }: World, room: string) => {
  const outside = roomAt({ rooms }, guestRooms[room].hallwayEntrance)
  return rooms[room].doors.find(({ to }) => to.room === outside)
}

/** Where a guest who is up for a leak in their room goes and stands. */
export const spotForLeak = (
  world: World,
  { room, doing }: Pick<Guest, "room" | "doing">,
): Place | null => {
  if (room === null || !isUpForLeak(doing) || isRising(doing)) return null
  const { interiorEntrance, guestDestination, hallwayEntrance } =
    world.guestRooms[room]
  if (doing === "toDoor") return interiorEntrance
  if (doing === "standsBy") return guestDestination
  const doorway = doorOf(world, room)?.doorway
  if (!doorway) return interiorEntrance
  // On the hallway's side, where its frame hides none of them
  const { x, y, width, height } = doorway
  return {
    x: Math.min(Math.max(hallwayEntrance.x, x), x + width),
    y: Math.min(Math.max(hallwayEntrance.y, y), y + height),
  }
}

const isAt = ({ place }: Guest, spot: Place | null) =>
  place.x === spot?.x && place.y === spot.y

/**
 * A guest who gets up to go to their door, from whatever they do, and waits there
 * until this minute.
 */
const called = ({ says: _, ...guest }: Guest, busyUntil: number): Guest => {
  void _
  const doing = beforeUpset(guest.doing)
  if (isRising(doing))
    return { ...guest, busyUntil, doing: { ...doing, then: "toDoor" } }
  const from = isInBed(guest) ? "bed" : isAtDesk(guest) ? "desk" : null
  return {
    ...{ ...guest, busyUntil },
    doing: from ? { rises: 0, from, then: "toDoor" } : "toDoor",
  }
}

/** One who was called for nothing. In bed they do what fits the hour. */
const sentBack = ({ busyUntil: _, ...guest }: Guest): Guest => {
  void _
  const { doing } = guest
  const isUp = !isRising(doing)
  return { ...guest, doing: isUp ? "toBed" : { ...doing, then: "toBed" } }
}

type Around = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "guests"
  | "doors"
  | "leaks"
  | "fixtures"
  | "litter"
  | "bags"
  | "towels"
>
type Leaking = Pick<GameState, "guests" | "doors" | "leaks">

/**
 * Whether a player is within so many tiles of the door of the room that they are
 * to make up, along the hallway.
 */
const isSomebodyWithin = (
  world: World,
  { players }: Around,
  { before }: Leak,
  tiles: number,
  { unitsPerTile }: Config,
) => {
  const door = world.guestRooms[before].hallwayEntrance
  const hallway = roomAt(world, door)
  return players.some(({ place, away }) => {
    const [dx, dy] = [place.x - door.x, place.y - door.y]
    return (
      !away &&
      roomAt(world, place) === hallway &&
      dx * dx + dy * dy <= (tiles * unitsPerTile) ** 2
    )
  })
}

const isSomebodyIn = (
  world: World,
  players: GameState["players"],
  room: string,
) => players.some(({ place, away }) => !away && roomAt(world, place) === room)

/** One room's leak and its guest after a step in which it hasn't begun yet. */
const beforeLeak = (
  world: World,
  around: Around,
  room: string,
  leak: Leak,
  guest: Guest,
  config: Config,
): Pick<Around, "leaks"> & Readonly<{ guest: Guest }> => {
  const { shoutTiles, upTiles, awayTiles, waitMinutes } = config.leak
  const { leaks, step, playFrom, players } = around
  const now = minutesAt(playStepAt({ step: step + 1, playFrom }), config)
  const isWithin = (tiles: number) =>
    isSomebodyWithin(world, around, leak, tiles, config)
  const isToMakeUp = isLeftUndone(world, around, leak.before, dayOf(now))
  if (!isUpForLeak(guest.doing)) {
    const isDue = isToMakeUp && isWithin(upTiles)
    const until = Math.floor(now) + waitMinutes
    return { guest: isDue ? called(guest, until) : guest, leaks }
  }
  const isNear = isWithin(awayTiles) || isSomebodyIn(world, players, room)
  if (!isToMakeUp || !isNear) return { guest: sentBack(guest), leaks }
  const { busyUntil = 0, ...waiting } = guest
  const door = doorOf(world, room)
  const isOpen = door !== undefined && around.doors[door.id]
  const isReady = isAt(guest, world.guestRooms[room].interiorEntrance)
  const isDue = isOpen || isWithin(shoutTiles) || now >= busyUntil
  if (!isReady || !isDue) return { guest, leaks }
  const says = { line: "leak", since: step + 1 } as const
  return {
    guest: { ...waiting, doing: "atDoor", says, leaked: 0 },
    leaks: { ...leaks, [room]: { work: 0 } },
  }
}

/** The guest while it drips. */
const whileDripping = (
  world: World,
  { players, step }: Around,
  room: string,
  guest: Guest,
  config: Config,
): Guest => {
  const { callMinutes, costsMoreAfter } = config.leak
  const leaked = Math.min(
    (guest.leaked ?? 0) + 1,
    stepsIn(costsMoreAfter, config),
  )
  const { says, ...silent } = guest
  if (guest.doing !== "atDoor") return { ...guest, leaked }
  const now = step + 1
  // Whoever is in there already hears all of it too.
  const isSaid = says !== undefined && isSaidBy(says, now, config)
  const isOver =
    isSomebodyIn(world, players, room) || leaked >= stepsIn(callMinutes, config)
  if (isSaid && isOver) return { ...silent, doing: "standsBy", leaked }
  const isDue = !says || now >= says.since + config.shoutEvery
  return {
    ...guest,
    leaked,
    ...(isDue && { says: { line: "leak", since: now } }),
  }
}

/** The guest once it is fixed: they say thank you, and then go to bed. */
const afterLeak = (
  world: World,
  { step }: Around,
  guest: Guest,
  config: Config,
): Guest => {
  if (!isUpForLeak(guest.doing)) return guest
  const now = step + 1
  const { says, ...silent } = guest
  if (says?.line !== "leakFixed") {
    const thanks = { line: "leakFixed", since: now } as const
    return { ...guest, doing: "standsBy", says: thanks, helpedAt: now }
  }
  return isAt(guest, spotForLeak(world, guest)) && isSaidBy(says, now, config)
    ? { ...silent, doing: "toBed" }
    : guest
}

/**
 * The leaks after a step, with the guests whose rooms they are in, of whom the
 * first who stays there sees to it, and the doors they open. It goes by where
 * players have walked to, and what they have worked on. A guest holds their door
 * open until they have gone out into it, and leaves it open.
 */
export const stepLeaks = (
  world: World,
  around: Around,
  config: Config,
): Leaking =>
  Object.keys(around.leaks).reduce<Around>((now, room) => {
    const leak = world.guestRooms[room].leak
    const guest = now.guests.find(
      (each) => each.plan === "stay" && each.room === room,
    )
    if (!leak || !guest) return now
    const state = now.leaks[room]
    const { guest: changed, leaks = now.leaks } =
      state === "notYet"
        ? beforeLeak(world, now, room, leak, guest, config)
        : {
            guest: isDripping(state)
              ? whileDripping(world, now, room, guest, config)
              : afterLeak(world, now, guest, config),
          }
    const door = changed.doing === "atDoor" && doorOf(world, room)
    const { doors, guests } = now
    return {
      ...now,
      leaks,
      doors: door && !doors[door.id] ? { ...doors, [door.id]: true } : doors,
      guests: shared(
        guests,
        guests.map((each) => (each === guest ? changed : each)),
      ),
    }
  }, around)
