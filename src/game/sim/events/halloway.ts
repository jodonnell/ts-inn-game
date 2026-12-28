import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { isInDoorway } from "@/src/sim/doors"
import { withEarned } from "@/src/sim/money"
import { seatWith, takenSeats } from "@/src/sim/seats"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import { frontDoorOf } from "@/src/sim/ways"
import { findRoom, roomAt, type World } from "@/src/sim/world"
import { lobbySeats } from "../places"
import { portionsOf, withFewer } from "../portions"
import { keptSeatsOf } from "../residents"
import type { WholeState } from "../state"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import type { NoteId } from "./lines"
import { told, walked, withEvents, withGuest } from "./now"
import { HALLOWAY } from "./numbers"
import type { Halloway } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * A guest has a friend in one of the seats of the lobby whom nobody else can see, and who would
 * like a glass of water. Who plays along has one seat fewer for the day, and is paid for it by
 * nobody.
 */

const start: TownEvent["start"] = (world, state, config) => {
  const taken = takenSeats({
    ...state,
    ...keptSeatsOf(state.town, state.guests),
  })
  const free = lobbySeats(world).filter(({ id }) => !taken.has(id))
  // His hat looks best on an armchair.
  const best = free.filter(({ kind }) => kind === "armchair")
  const seat = oneOf(state, "halloway sits", best.length > 0 ? best : free)
  const today = todayOf(state, config)
  const friend = oneOf(
    ...([state, "halloway"] as const),
    freeGuests(state, true).filter(({ checksOut }) => checksOut > today),
  )
  if (!seat || !friend) return state
  return withEvents(withGuest(state, calledUp(world, friend)), {
    halloway: {
      ...{ friend: friend.id, seat: seat.id },
      ...{ does: "comes", since: state.step },
    },
  })
}

/** The state with him on his way out, through a door that nobody opens. */
const leaving = (
  world: World,
  state: WholeState,
  { friend, seat }: Halloway,
  note: NoteId,
): WholeState => {
  const door = frontDoorOf(world)
  const next = sentBack(state, [friend])
  return told(
    withEvents(
      { ...next, doors: { ...next.doors, ...(door && { [door.id]: true }) } },
      { halloway: { friend, seat, does: "goes", since: state.step } },
    ),
    note,
  )
}

/** The state once the door has shut behind him, or null while somebody stands in it. */
const gone = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState | null => {
  const door = frontDoorOf(world)
  if (door && isInDoorway(door, state, config)) return null
  const doors = { ...state.doors, ...(door && { [door.id]: false }) }
  return withEvents({ ...state, doors }, { halloway: undefined })
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const him = state.town?.events?.halloway
  if (!him) return state
  const { does, since } = him
  if (does === "goes")
    return state.step - since < HALLOWAY.door
      ? state
      : (gone(world, state, config) ?? state)
  if (does === "sits") {
    const now = timeOf(state, config)
    const isLate =
      minutesIntoDay(now, config) >= HALLOWAY.leaves ||
      dayOf(now, config) > todayOf({ step: since }, config)
    if (!isLate) return state
    const day = todayOf(state, config)
    const earned = withEarned(state, HALLOWAY.pays, day)
    return leaving(world, { ...state, earned }, him, "hallowayPaid")
  }
  const friend = state.guests.find(({ id }) => id === him.friend)
  if (!friend) return withEvents(state, { halloway: undefined })
  if (does === "asks") {
    const most = (HALLOWAY.waits * config.stepsPerDay) / MINUTES_PER_DAY
    if (state.step - since < most) return state
    const minds = minding(state, ({ id }) => id === him.friend)
    return leaving(world, minds, him, "hallowayTired")
  }
  const { beside } = seatWith(world, him.seat)!
  let now = state
  for (let i = 0; i < many; i += 1) {
    const at = now.guests.find(({ id }) => id === him.friend)!
    const { who, doors, isThere } = walked(world, now, at, beside, config)
    now = { ...withGuest(now, who), doors }
    if (!isThere) continue
    const asks = { ...him, does: "asks", since: state.step } as const
    return told(withEvents(now, { halloway: asks }), "hallowayCame")
  }
  return now
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const him = town?.events?.halloway
  const friend = guests.find(({ id }) => id === him?.friend)
  if (!town || him?.does !== "asks" || !friend) return []
  const isDry = portionsOf(town, "water") === 0
  const line = isDry ? "hallowayWaits" : "hallowayAsks"
  return [{ who: friend.id, place: friend.place, line, isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const him = state.town?.events?.halloway
  if (line !== "hallowayAsks" || him?.does !== "asks") return state
  const town = withFewer(state.town!, 1, "water")
  return withEvents(sentBack({ ...state, town }, [him.friend]), {
    halloway: { ...him, does: "sits", since: state.step },
  })
}

/** Whoever says that nobody sits there has said it before all who do. */
const walkedOff: TownEvent["walkedOff"] = (world, state, { line }) => {
  const him = state.town?.events?.halloway
  if (line !== "hallowayAsks" || him?.does !== "asks") return state
  // The water has run out meanwhile, and he waits for some.
  if (portionsOf(state.town!, "water") === 0) return state
  const lobby = roomAt(world, world.desk)
  const saw = minding(
    state,
    ({ room, place }) => room !== null && findRoom(world, place) === lobby,
  )
  return leaving(world, saw, him, "hallowayHurt")
}

export const halloway: TownEvent = {
  id: "mr-halloway",
  fromDay: 1,
  comes: HALLOWAY.comes,
  ...{ start, step, talkers, heardOut, walkedOff },
}
