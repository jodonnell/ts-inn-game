import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import { findRoom, type World } from "@/src/sim/world"
import { isOut } from "../people"
import type { WholeState } from "../state"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import { told, walked, withEvents, withGuest } from "./now"
import { ONE_TOO_MANY } from "./numbers"
import type { Count } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * A guest can't sleep, and counts all others: they knock at one door after another, and wake
 * whoever is in there. If somebody counts along, they do so without a sound, which takes longer,
 * but less long with two. Or they are sent to bed, and leave the next day.
 */

/** The rooms of all others, each the nearest to the one before. */
const roundFrom = (world: World, { guests }: WholeState, own: Guest) => {
  const doorOf = (room: string) => world.guestRooms[room].hallwayEntrance
  let left = guests.flatMap(({ id, room }) =>
    room !== null && id !== own.id ? [room] : [],
  )
  const round: string[] = []
  let at = doorOf(own.room!)
  while (left.length > 0) {
    const [next] = left.toSorted(
      (one, other) =>
        farBetween(doorOf(one), at) - farBetween(doorOf(other), at),
    )
    round.push(next)
    at = doorOf(next)
    left = left.filter((room) => room !== next)
  }
  return round
}

const start: TownEvent["start"] = (world, state) => {
  const guest = oneOf(state, "one too many", freeGuests(state, true))
  if (!guest) return state
  const left = roundFrom(world, state, guest)
  if (left.length < 2) return state
  const count: Count = {
    ...{ who: guest.id, left, did: 0, work: 0 },
    ...{ does: "goes", since: state.step },
  }
  return told(
    withEvents(withGuest(state, calledUp(world, guest)), { count }),
    "countBegins",
  )
}

/** How many players count along at this place. */
const helpersAt = (
  world: World,
  state: WholeState,
  { place }: Guest,
  config: Config,
): number =>
  state.players.filter(
    (each) =>
      !each.away &&
      each.inBed === undefined &&
      !isOut(state, each.id) &&
      findRoom(world, each.place) === findRoom(world, place) &&
      farBetween(each.place, place) <= ONE_TOO_MANY.near * config.unitsPerTile,
  ).length

/** The state once they have been at the door of the first room that is left. */
const counted = (
  world: World,
  state: WholeState,
  count: Count,
  isQuiet: boolean,
): WholeState => {
  const [room, ...left] = count.left
  const { isHelped, ...rest } = count
  const isIn = (guest: Guest) =>
    guest.room === room && findRoom(world, guest.place) === room
  return withEvents(isQuiet ? state : minding(state, isIn), {
    count: {
      ...{ ...rest, left, did: count.did + 1, work: 0 },
      ...{ does: "goes", since: state.step },
      // Who has left them alone with it is asked again.
      ...(isQuiet && isHelped && { isHelped }),
      ...(!isQuiet && { hasKnocked: true }),
    },
  })
}

/** One step of it, or null once it is over. */
const goesOn = (
  world: World,
  state: WholeState,
  config: Config,
): WholeState | null => {
  const count = state.town!.events!.count!
  const guest = state.guests.find(({ id }) => id === count.who)
  if (!guest || guest.room === null) return null
  const [room] = count.left
  if (room === undefined) return null
  if (count.does === "goes") {
    const goal = world.guestRooms[room].hallwayEntrance
    const { who, doors, isThere } = walked(world, state, guest, goal, config)
    const next = { ...withGuest(state, who), doors }
    const at = { ...count, does: "knocks", since: state.step } as const
    return isThere ? withEvents(next, { count: at }) : next
  }
  const helpers = count.isHelped ? helpersAt(world, state, guest, config) : 0
  const work = count.work + Math.max(1, helpers)
  const { quiet, knocks } = ONE_TOO_MANY
  return work >= (helpers > 0 ? quiet : knocks)
    ? counted(world, state, count, helpers > 0)
    : withEvents(state, { count: { ...count, work } })
}

/** The state once all have been counted, or there is nobody left to do it. */
const done = (state: WholeState, config: Config): WholeState => {
  const { who, isHelped, hasKnocked } = state.town!.events!.count!
  const over = withEvents(state, { count: undefined })
  if (!state.guests.some(({ id, room }) => id === who && room !== null))
    return over
  const back = sentBack(over, [who])
  if (!isHelped || hasKnocked) return told(back, "countWrong")
  const day = todayOf(state, config)
  const earned = withEarned(back, ONE_TOO_MANY.pays, day)
  return told({ ...back, earned }, "countRight")
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const { count, talks = {} } = state.town?.events ?? {}
  // They stand there while somebody has words with them.
  if (!count || Object.values(talks).some(({ who }) => who === count.who))
    return state
  let now = state
  for (let i = 0; i < many; i += 1) {
    const next = goesOn(world, now, config)
    if (!next) return done(now, config)
    now = next
  }
  return now
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const count = town?.events?.count
  const guest = guests.find(({ id }) => id === count?.who)
  if (!count || count.isHelped || !guest) return []
  const { id: who, place } = guest
  return [{ who, place, line: "countAsks", isNews: true }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const count = state.town?.events?.count
  return line === "countAsks" && count
    ? withEvents(state, { count: { ...count, isHelped: true } })
    : state
}

const walkedOff: TownEvent["walkedOff"] = (_, state, { line }, config) => {
  const count = state.town?.events?.count
  if (line !== "countAsks" || !count || count.isHelped) return state
  const leaves = todayOf(state, config) + 1
  const cross = minding(state, ({ id }) => id === count.who)
  const guests = cross.guests.map((each) =>
    each.id === count.who
      ? { ...each, checksOut: Math.min(each.checksOut, leaves) }
      : each,
  )
  return told(
    withEvents(sentBack({ ...cross, guests }, [count.who]), {
      count: undefined,
    }),
    "countSent",
  )
}

export const oneTooMany: TownEvent = {
  id: "one-too-many",
  // There are enough rooms by then for it to matter.
  fromDay: 2,
  comes: ONE_TOO_MANY.comes,
  ...{ start, step, talkers, heardOut, walkedOff },
}
