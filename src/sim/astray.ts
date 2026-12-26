import { isAsleep } from "./beds"
import type { Config } from "./config"
import { doorOf } from "./doors"
import { goesBackTo } from "./intruding"
import { hasItsNumber, numberOn } from "./numbers"
import { shared } from "./shared"
import type { GameState, Guest } from "./state"
import { findRoom, placeOf, roomAt, type Place, type World } from "./world"

/*
 * Guests who can't tell which room is theirs, as its number is off the door: see
 * numbers.ts. On their way to it, from anywhere, they walk into another: the one that has
 * their number on its door by now, or else any that has none of its own. They look around
 * in there, say sorry, and find their own at the second try. Once all others have their
 * numbers they know theirs without. Whoever stays in the room that they walk into, awake
 * or asleep, shouts at them, and minds it once a stay. So does who got lost.
 */

/** Whether they are on their way to their room, so that they can get lost. */
export const isGoingToRoom = ({ plan }: Pick<Guest, "plan">): boolean =>
  plan === "walk" || plan === "comeBack" || plan === "goUp"

type Around = Pick<GameState, "numbers" | "wrongNumbers" | "closedRooms">

/** The room outside a guest room. */
const outsideOf = (world: World, room: string) =>
  roomAt(world, world.guestRooms[room].hallwayEntrance)

/** Just inside of a guest room. */
const insideOf = (world: World, room: string): Place => {
  const id = doorOf(world, room)?.id
  const door = world.rooms[outsideOf(world, room)].doors.find(
    (each) => each.id === id,
  )
  return door
    ? placeOf(world.rooms, door.to)
    : world.guestRooms[room].hallwayEntrance
}

/**
 * Where a guest who is astray walks to, or null for one who isn't, or not any more. Who
 * sees their own number up again before they are in the wrong room goes there instead.
 */
export const wrongWayOf = (
  world: World,
  around: Around,
  { astray, room, place }: Guest,
  { numbers: { looksSteps } }: Config,
): Place | null => {
  if (!astray || room === null || astray.looked >= looksSteps) return null
  if (around.closedRooms.includes(astray.room)) return null
  const isIn = findRoom(world, place) === astray.room
  if (!isIn && hasItsNumber(around, room)) return null
  return insideOf(world, astray.room)
}

/** The room that a guest takes for theirs, or undefined if they find their own. */
const mistakenFor = (
  world: World,
  state: Around,
  room: string,
  step: number,
): string | undefined => {
  if (hasItsNumber(state, room)) return undefined
  const others = Object.keys(world.guestRooms).filter(
    (each) => each !== room && !state.closedRooms.includes(each),
  )
  const misleading = others.find((each) => numberOn(state, each) === room)
  if (misleading) return misleading
  const bare = others.filter((each) => !hasItsNumber(state, each))
  // As good as by chance, as nobody gets there at a set step
  return bare[step % bare.length]
}

/** The guest once they aren't lost any more, or the same one if they weren't. */
const foundRoom = (guest: Guest): Guest => {
  if (!guest.astray) return guest
  const { astray: _, ...others } = guest
  void _
  return others
}

/** The guest after a step on their way to their room, or once that is over. */
const stepLost = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): Guest => {
  const { astray, room, place, through } = guest
  if (!isGoingToRoom(guest) || room === null) return foundRoom(guest)
  if (!astray) {
    const outside = outsideOf(world, room)
    const isOutside =
      findRoom(world, place) === outside && (through?.to ?? outside) === outside
    const other = isOutside && mistakenFor(world, state, room, state.step)
    return other ? { ...guest, astray: { room: other, looked: 0 } } : guest
  }
  const goal = wrongWayOf(world, state, guest, config)
  if (!goal || through || place.x !== goal.x || place.y !== goal.y) return guest
  return {
    ...{ ...guest, astray: { ...astray, looked: astray.looked + 1 } },
    ...(astray.looked === 0 && {
      lostWay: true,
      says: { line: "isNotMyRoom", since: state.step },
    }),
  }
}

/** The guest once somebody who is lost has just walked in on them. */
const walkedInOn = (guest: Guest, step: number): Guest => {
  const then = isAsleep(guest) ? undefined : goesBackTo(guest.doing)
  if (then === null) return guest
  return {
    ...{ ...guest, strangerIn: true },
    doing: { upset: 0, ...(then && { then }) },
    says: { line: "isMyRoom", since: step },
  }
}

/** The guests at the end of a step, some of them lost, or with somebody lost in their room. */
export const stepAstray = (
  world: World,
  before: GameState["guests"],
  state: GameState,
  config: Config,
): GameState["guests"] => {
  const { step, guests } = state
  /** The rooms that somebody has walked into by mistake in this step. */
  const entered = guests.flatMap(({ id, astray, place }) => {
    if (!astray) return []
    const was = before.find((guest) => guest.id === id)
    return was &&
      findRoom(world, place) === astray.room &&
      findRoom(world, was.place) !== astray.room
      ? [astray.room]
      : []
  })
  return shared(
    guests,
    guests.map((guest) => {
      const { plan, room } = guest
      return plan === "stay" && room !== null && entered.includes(room)
        ? walkedInOn(guest, step)
        : stepLost(world, state, guest, config)
    }),
  )
}
