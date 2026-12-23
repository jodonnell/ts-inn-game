import { bedOf, withBedUnmade } from "./beds"
import { minutesAt, playStepAt } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { isFullyClean, wrongIn } from "./faults"
import { isInSuite } from "./intruding"
import { offWork } from "./outings"
import { isHereToParty } from "./purposes"
import { numberIn, randomBelow } from "./random"
import type { GameState, Guest } from "./state"
import { isAtWork, isOnOuting } from "./stays"
import { isSaidBy } from "./talking"
import { roomAt, type Litter, type World } from "./world"

/*
 * A guest who goes out for a while leaves their room to be made up: the bed, the
 * towels and a thing or two on the floor. All of it is put right as in a room that
 * nobody has yet. As they come back they look whether it was done. Who only goes out
 * in the evening, to party, leaves nothing to do.
 *
 * Who goes down to work in the lobby leaves it so as well, but once a day: during a
 * break they find it as it is, and only look at it once their work is over.
 */

type Rooms = Pick<
  GameState,
  | "step"
  | "playFrom"
  | "players"
  | "guests"
  | "fixtures"
  | "litter"
  | "bins"
  | "bags"
  | "towels"
  | "cups"
  | "linen"
  | "random"
>

/** Whether a guest is in their room, or still in its door, or shutting it. */
const isInOwnRoom = (world: World, { room, place, through }: Guest) =>
  room !== null && (roomAt(world, place) === room || through?.from === room)

/** Whether somebody else of a guest's room is in it. */
const isShared = (world: World, guests: readonly Guest[], guest: Guest) =>
  guests.some(
    (each) =>
      each.id !== guest.id &&
      each.room === guest.room &&
      isInOwnRoom(world, each),
  )

/** Whether a guest is checking out, or has: they don't come back to their room. */
const isGoingForGood = ({ plan }: Guest) =>
  plan === "bringKey" || plan === "checkOut" || plan === "leave"

/**
 * Whether a room is to be made up: it isn't fully clean, and its guests have gone
 * out and left it so, or for good, or nobody has it. For a while it begins with
 * what `stepRooms` does as they go.
 */
export const isToMakeUp = (
  world: World,
  state: Pick<
    GameState,
    | "guests"
    | "fixtures"
    | "litter"
    | "bins"
    | "bags"
    | "towels"
    | "cups"
    | "linen"
  >,
  room: string,
): boolean => {
  const isLeft = state.guests
    .filter((guest) => guest.room === room)
    .every(
      (guest) =>
        !isInOwnRoom(world, guest) &&
        (isGoingForGood(guest) ||
          (!isHereToParty(guest) &&
            (isOnOuting(guest) || isAtWork(guest)) &&
            !guest.leavesMess)),
    )
  return isLeft && !isFullyClean(world, state, room)
}

/**
 * A room as its guest leaves it. Of its things, only one that is put away can land
 * on the floor again, somewhere it may: the towels, and some of the others.
 */
const leftToMakeUp = <T extends Rooms>(
  world: World,
  state: T,
  room: string,
  { makingUp }: Config,
): T => {
  let { random } = state
  const draw = (below: number) => {
    const drawn = randomBelow(random, below)
    random = drawn.random
    return drawn.value
  }
  const away = world.rooms[room].litter.filter(
    ({ id, landsAt = [] }) =>
      landsAt.length > 0 && state.litter[id].kind === "putAway",
  )
  const others = away.filter(({ kind }) => kind !== "towels")
  const count = numberIn(makingUp.othersLeft, random)
  random = count.random
  const some: Litter[] = []
  while (some.length < count.value && others.length > 0)
    some.push(...others.splice(draw(others.length), 1))
  const landed = [...away.filter(({ kind }) => kind === "towels"), ...some].map(
    ({ id, landsAt = [] }) =>
      [id, { kind: "floor", ...landsAt[draw(landsAt.length)] }] as const,
  )
  return {
    ...state,
    fixtures: withBedUnmade(world, state.fixtures, room),
    litter: { ...state.litter, ...Object.fromEntries(landed) },
    random,
  }
}

/** What a guest says as they find their room made up, or their bed not made. */
const FINDS = {
  ...{ madeUp: "findsRoomMadeUp", notMadeUp: "findsRoomNotMadeUp" },
} as const satisfies Record<string, LineId>

/**
 * A guest who has just come back to their room, and looks at it. They only mind
 * the bed, but are pleased only if it is fully clean.
 */
const lookAround = <T extends Rooms>(
  world: World,
  { step, ...state }: T,
  room: string,
  guest: Guest,
  config: Config,
): Guest => {
  if (!bedOf(world, room)) return guest
  const wrong = wrongIn(world, state, room)
  const isMade = wrong === null || wrong === "floor"
  if (isMade && !isFullyClean(world, state, room)) return guest
  const found = isMade ? "madeUp" : "notMadeUp"
  const { says } = guest
  const isBusy = says !== undefined && !isSaidBy(says, step, config)
  return {
    ...{ ...guest, [found]: true },
    ...(!isBusy && { says: { line: FINDS[found], since: step } }),
  }
}

/** The same without what they said of their room, once it has been said. */
const hushed = (guest: Guest, step: number, config: Config): Guest => {
  const { says, ...silent } = guest
  const isOfRoom = Object.values(FINDS).some((line) => line === says?.line)
  return says && isOfRoom && isSaidBy(says, step, config) ? silent : guest
}

/**
 * The inn after guests have walked a step: the room of each who has just gone out
 * is to be made up, once nobody of it is left inside, nor any player who would
 * see it happen. Who has just come back to theirs looks at it, unless somebody
 * else of it was there meanwhile, or a player all the time. So does who is in it
 * once their work in the lobby is over.
 */
export const stepRooms = <T extends Rooms>(
  world: World,
  before: readonly Guest[],
  after: T,
  config: Config,
): T => {
  const now = minutesAt(playStepAt(after), config)
  return after.guests.reduce((state, guest) => {
    const was = before.find(({ id }) => id === guest.id)
    const { room } = guest
    if (!was || room === null || isHereToParty(guest)) return state
    const { leavesMess, ...others } = hushed(guest, after.step, config)
    const withGuest = <S extends T>(from: S, changed: Guest): S => ({
      ...from,
      guests: from.guests.map((each) => (each === guest ? changed : each)),
    })
    const isEmpty = !isShared(world, after.guests, guest)
    if (guest.shift && guest.plan === "stay" && now >= guest.shift.until) {
      const off = offWork(others)
      return isEmpty && !leavesMess
        ? withGuest(state, lookAround(world, state, room, off, config))
        : withGuest(state, off)
    }
    if (was.plan === "comeBack" && guest.plan === "stay") {
      const isLeft = !after.guests.some(
        (each) => each.room === room && each.leavesMess,
      )
      return isEmpty && isLeft
        ? withGuest(state, lookAround(world, state, room, others, config))
        : withGuest(state, others)
    }
    const isLeaving =
      was.plan === "goOut" &&
      isInOwnRoom(world, was) &&
      !isInOwnRoom(world, guest)
    const isAway =
      guest.plan === "goOut" ||
      guest.plan === "out" ||
      (isAtWork(guest) && guest.plan !== "goUp" && !isInOwnRoom(world, guest))
    const leaves = isEmpty && (isLeaving || (leavesMess && isAway))
    const isSeen = () =>
      after.players.some(
        ({ place, away }) => !away && isInSuite(world, room, place),
      )
    if (leaves && !isSeen())
      return withGuest(leftToMakeUp(world, state, room, config), others)
    if (leaves && !leavesMess)
      return withGuest(state, { ...others, leavesMess: true })
    // Else all that may have changed is what they say.
    return others.says === guest.says
      ? state
      : withGuest(state, { ...others, ...(leavesMess && { leavesMess }) })
  }, after)
}
