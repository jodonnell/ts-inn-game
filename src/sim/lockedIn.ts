import { MINUTES_PER_DAY, dayOf, stepsIn, timeOf, todayOf } from "./clock"
import type { Config } from "./config"
import type { LineId } from "./dialogue"
import { roomsInView } from "./doors"
import {
  keyOfMark,
  MARKS,
  oldKeyOf,
  scatterKeys,
  type Mark,
  type OldKeyId,
} from "./oldKeys"
import { deal } from "@/src/shared/sim/random"
import { shared, withChanged } from "./shared"
import { isSaidBy, lineSteps, withoutSaid } from "./speech"
import { isInTalk } from "./standing"
import { staffIn } from "./staff"
import type { GameState, Guest, LockedIn } from "./state"
import { checkingOutOn } from "./tryOutGuests"
import { placeOf, roomAt, type InnDoor, type World } from "./world"

/*
 * A guest who is locked in their own bathroom, on some later days: see laterEvents.ts. One of
 * the old keys that lie about fits, see oldKeys.ts: the lock has the same mark, and whoever
 * knocks is told which by the guest. Another gets stuck in it for a while. If nobody finds
 * the right one, the door gives way by itself in the end.
 */

/** What they say of the lock, by its mark. */
export const CLUE_OF = {
  ...{ moon: "moonOnLock", star: "starOnLock" },
  ...{ heart: "heartOnLock", clover: "cloverOnLock" },
} as const satisfies Record<Mark, LineId>

/** In place of the one of those above that is true. */
const CLUE = "clue"
/** What they shout, by how long they have been in there: one after another, over and over. */
const SHOUTS = {
  calm: ["stuckHello", CLUE, "stuckWashing"],
  cross: ["stuckHearsYou", CLUE, "stuckSoap"],
  wild: ["stuckLivesHere", CLUE, "stuckMeeting", "stuckTowels"],
} as const satisfies Record<
  keyof Config["lockedIn"]["moods"],
  readonly (LineId | typeof CLUE)[]
>
/** What they say as they come out. */
const OUT = ["outSoon", "outAtLast", "doorGaveWay"] as const
type OutLine = (typeof OUT)[number]

/** What a tap at the locked door does: it tries the old key in hand, */
export type TryKeyTap = Readonly<{ kind: "tryKey"; id: OldKeyId }>
/** and without one asks who is in there about the lock. */
export type AskAtDoorTap = Readonly<{ kind: "askAtDoor" }>
/** It does nothing while a wrong key is stuck. */
export type KeyIsStuckTap = Readonly<{ kind: "keyIsStuck" }>
export type LockTap = TryKeyTap | AskAtDoorTap | KeyIsStuckTap

type AtLock = Pick<GameState, "step" | "lockedIn" | "oldKeys">

/** What a tap at a door does if it is the locked one, for a player with this in hand. */
export const lockTapOf = (
  state: AtLock,
  door: string,
  playerId: string,
  { lockedIn: { stuckSteps } }: Config,
): LockTap | null => {
  const { step, lockedIn } = state
  if (lockedIn?.door !== door) return null
  const id = oldKeyOf(state, playerId)
  if (!id) return { kind: "askAtDoor" }
  const { jams } = lockedIn
  return jams !== undefined && step < jams + stuckSteps
    ? { kind: "keyIsStuck" }
    : { kind: "tryKey", id }
}

/** The door from a guest room to its bathroom, as seen from the room. */
export const bathroomDoorOf = (
  { rooms, guestRooms }: Pick<World, "rooms" | "guestRooms">,
  room: string,
): InnDoor | undefined =>
  rooms[room].doors.find(({ to }) => to.room === guestRooms[room].bathroom)

/**
 * Whether a player or Sally is in one of these rooms, or can look into it. So nobody is
 * shut in there too, also none whose window is gone.
 */
const isSeen = (
  world: World,
  {
    players,
    maid,
    cleaners,
    doors,
  }: Pick<GameState, "players" | "maid" | "cleaners" | "doors">,
  rooms: readonly string[],
): boolean =>
  [...players, ...staffIn({ maid, cleaners })].some(({ place }) =>
    roomsInView(world, doors, roomAt(world, place)).some((room) =>
      rooms.includes(room),
    ),
  )

/**
 * Whether it can happen to a guest now: they are up in their room, alone and with nothing
 * else on, stay for the night, and nobody sees how they got in there.
 */
const canBeLockedIn = (
  world: World,
  state: GameState,
  guest: Guest,
  config: Config,
): boolean => {
  const { id, room, plan, doing, checksOut, abed, wants, hungover } = guest
  if (room === null || plan !== "stay" || abed || wants || hungover)
    return false
  if (doing !== "reading" && doing !== "working") return false
  const isBusy = guest.seat ?? guest.shift ?? guest.bitten ?? guest.leavesMess
  if (isBusy !== undefined || isInTalk(state.players, id)) return false
  // Friends wait for them to come down: see surpriseParty.ts.
  if (state.party?.guest === id) return false
  if (checksOut <= dayOf(timeOf(state, config), config)) return false
  const { bathroom } = world.guestRooms[room]
  const { calls, rings } = state.phone
  return (
    bathroom !== undefined &&
    bathroomDoorOf(world, room) !== undefined &&
    rings?.by !== id &&
    !calls.some(({ by }) => by === id) &&
    !state.guests.some((each) => each !== guest && each.room === room) &&
    !isSeen(world, state, [room, bathroom])
  )
}

/** The state with one of the guests locked in their bathroom, if any can be. */
export const lockIn = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  if (state.lockedIn) return state
  const able = state.guests.filter((guest) =>
    canBeLockedIn(world, state, guest, config),
  )
  if (able.length === 0) return state
  const { dealt, random } = deal(able, 1, state.random)
  const [guest] = dealt
  const door = bathroomDoorOf(world, guest.room!)!
  const lock = deal(MARKS, 1, random)
  const keys = scatterKeys(world, state, config, lock.random)
  const { doing: _, busyUntil: __, says: ___, ...rest } = guest
  void [_, __, ___]
  return {
    ...state,
    random: keys.random,
    oldKeys: keys.oldKeys,
    lockedIn: {
      ...{ guest: guest.id, door: door.id, since: state.step },
      mark: lock.dealt[0],
    },
    doors: { ...state.doors, [door.id]: false },
    guests: withChanged(state.guests, guest.id, () => ({
      ...{ ...rest, plan: "stuck", place: placeOf(world.rooms, door.to) },
    })),
  }
}

/** The guests of such a day to try it out: none of them leaves on it. */
export const allStay = (
  _: World,
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  guests: state.guests.map((guest) =>
    checkingOutOn(guest, todayOf(state, config) + 3),
  ),
})

/** The state from which on a guest is to get locked in, as soon as it can happen to one. */
export const lockSomebodyIn = (
  state: GameState,
  config: Config,
): GameState => ({
  ...state,
  troubles: { ...state.troubles, stuckAt: Math.floor(timeOf(state, config)) },
})

/** The state at the end of a step, with one locked in if so, or if it is too late for it. */
export const stepStuck = (
  world: World,
  state: GameState,
  config: Config,
): GameState => {
  const { stuckAt, ...troubles } = state.troubles
  if (stuckAt === undefined) return state
  const { atLatest } = config.troubles.lockedIn
  if (timeOf(state, config) >= troubles.day * MINUTES_PER_DAY + atLatest)
    return { ...state, troubles }
  const next = lockIn(world, state, config)
  return next === state ? state : { ...next, troubles }
}

type Locked = Pick<GameState, "lockedIn" | "oldKeys" | "doors" | "guests">

/**
 * The state as the door opens: they go back to bed, and mind nobody who is there. The old
 * keys are put away where nobody finds them again.
 */
const letOut = <T extends Locked>(state: T, step: number, line: OutLine): T => {
  const { lockedIn, doors, guests } = state
  if (!lockedIn) return state
  return {
    ...{ ...state, lockedIn: null, oldKeys: {} },
    doors: { ...doors, [lockedIn.door]: true },
    guests: withChanged(guests, lockedIn.guest, (guest) => ({
      ...{ ...guest, plan: "goUp", doing: "toBed", freedAt: step },
      ...(line === "outSoon" && { letOutSoon: true }),
      says: { line, since: step },
    })),
  }
}

/** The state after a player's tap at the locked door, from this step on. */
export const tapLock = <T extends Locked>(
  state: T,
  tap: LockTap,
  playerId: string,
  step: number,
  config: Config,
): T => {
  const { lockedIn, guests } = state
  // Somebody settled before them may have opened it.
  if (!lockedIn) return state
  const withLine = (line: LineId): T => ({
    ...state,
    guests: withChanged(guests, lockedIn.guest, (guest) => ({
      ...guest,
      says: { line, since: step },
    })),
  })
  const now = lockTapOf({ ...state, step }, lockedIn.door, playerId, config)
  if (tap.kind === "askAtDoor") {
    const clue = CLUE_OF[lockedIn.mark]
    const { says } = guests.find(({ id }) => id === lockedIn.guest)!
    const isTelling = says?.line === clue && !isSaidBy(says, step, config)
    return isTelling ? state : withLine(clue)
  }
  if (tap.kind === "keyIsStuck" || now?.kind !== "tryKey") return state
  const isSoon =
    step - lockedIn.since < stepsIn(config.lockedIn.soonWithin, config)
  return tap.id === keyOfMark(lockedIn.mark)
    ? letOut(state, step, isSoon ? "outSoon" : "outAtLast")
    : { ...withLine("wrongKey"), lockedIn: { ...lockedIn, jams: step } }
}

/** The next thing that they shout, if it is time for it. */
const shoutNext = (
  { says }: Guest,
  { since, mark }: LockedIn,
  step: number,
  config: Config,
): LineId | null => {
  const { moods } = config.lockedIn
  const minutes = ((step - since) * MINUTES_PER_DAY) / config.stepsPerDay
  const mood = (["wild", "cross", "calm"] as const).find(
    (each) => minutes >= moods[each].from,
  )!
  const { every } = moods[mood]
  const last = says ? says.since + lineSteps(says.line, config) : since
  // The first comes a little after they have found out.
  if (step < last + (says ? every : config.replySteps)) return null
  const lines: readonly LineId[] = SHOUTS[mood].map((line) =>
    line === CLUE ? CLUE_OF[mark] : line,
  )
  return lines[
    (lines.findIndex((line) => line === says?.line) + 1) % lines.length
  ]
}

/**
 * The state at the end of a step: who is locked in shouts now and then, and the door may
 * have given way.
 */
export const stepLockedIn = (
  _: World,
  before: GameState,
  config: Config,
): GameState => {
  const { step, lockedIn } = before
  const isOut = before.guests.some(({ says }) =>
    OUT.some((line) => line === says?.line),
  )
  const state = isOut
    ? {
        ...before,
        guests: shared(
          before.guests,
          before.guests.map((guest) => withoutSaid(guest, OUT, step, config)),
        ),
      }
    : before
  if (!lockedIn) return state
  const { givesWayAfter, costsAfter } = config.lockedIn
  const steps = step - lockedIn.since
  if (steps >= stepsIn(givesWayAfter, config))
    return letOut(state, step, "doorGaveWay")
  const guest = state.guests.find(({ id }) => id === lockedIn.guest)!
  const line = shoutNext(guest, lockedIn, step, config)
  const isLong = !guest.stuckLong && steps >= stepsIn(costsAfter, config)
  if (!line && !isLong) return state
  return {
    ...state,
    guests: withChanged(state.guests, guest.id, (each) => ({
      ...each,
      ...(isLong && { stuckLong: true }),
      ...(line && { says: { line, since: step } }),
    })),
  }
}
