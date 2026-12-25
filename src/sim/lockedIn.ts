import { dayOf, stepsIn, timeOf } from "./clock"
import type { Config } from "./config"
import { roomsInView } from "./doors"
import { deal } from "./random"
import { withChanged } from "./shared"
import { isInTalk } from "./standing"
import type { GameState, Guest } from "./state"
import { placeOf, roomAt, type InnDoor, type World } from "./world"

/*
 * A guest who is locked in their own bathroom, on some later days: see troubles.ts. The
 * door won't open for anybody, until it gives way by itself in the end.
 */

/** The door from a guest room to its bathroom, as seen from the room. */
export const bathroomDoorOf = (
  { rooms, guestRooms }: Pick<World, "rooms" | "guestRooms">,
  room: string,
): InnDoor | undefined =>
  rooms[room].doors.find(({ to }) => to.room === guestRooms[room].bathroom)

/** Whether a player is in one of these rooms, or can look into it. */
const isSeen = (
  world: World,
  { players, doors }: Pick<GameState, "players" | "doors">,
  rooms: readonly string[],
): boolean =>
  players.some(
    ({ away, place }) =>
      !away &&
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
  const { dealt, random } = deal(able, 1, state.troubles.random)
  const [guest] = dealt
  const door = bathroomDoorOf(world, guest.room!)!
  const { doing: _, busyUntil: __, says: ___, ...rest } = guest
  void [_, __, ___]
  return {
    ...state,
    troubles: { ...state.troubles, random },
    lockedIn: { guest: guest.id, door: door.id, since: state.step },
    doors: { ...state.doors, [door.id]: false },
    guests: withChanged(state.guests, guest.id, () => ({
      ...{ ...rest, plan: "stuck", place: placeOf(world.rooms, door.to) },
    })),
  }
}

/** The state as the door opens: they go back to bed, and mind nobody who is there. */
const letOut = (state: GameState, step: number): GameState => {
  const { lockedIn, doors, guests } = state
  if (!lockedIn) return state
  return {
    ...{ ...state, lockedIn: null },
    doors: { ...doors, [lockedIn.door]: true },
    guests: withChanged(guests, lockedIn.guest, (guest) => ({
      ...{ ...guest, plan: "goUp", doing: "toBed", helpedAt: step },
    })),
  }
}

/** The state at the end of a step, in which the door may have given way. */
export const stepLockedIn = (
  _: World,
  state: GameState,
  config: Config,
): GameState => {
  const { lockedIn, step } = state
  if (!lockedIn) return state
  const { givesWayAfter } = config.lockedIn
  return step - lockedIn.since < stepsIn(givesWayAfter, config)
    ? state
    : letOut(state, step)
}
