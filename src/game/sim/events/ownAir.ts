import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { dayOf, minutesIntoDay, timeOf, todayOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import { isStuck } from "@/src/sim/walking"
import { findRoom, type Place, type World } from "@/src/sim/world"
import { burnsInADay } from "../generator"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import { told, withEvents, withGuest } from "./now"
import { OWN_AIR } from "./numbers"
import type { TownEvent } from "./townEvent"

/*
 * A guest doesn't trust the air of the inn, and has built a machine that makes some of their own.
 * The generator burns far more for as long as it runs. It is only heard at the door of their
 * room, so one has to go and find it. They pay for what it burns, or have its plug pulled.
 */

/** Where it stands in a room: on free floor, as near as can be to where its guest is, but not in their way. */
const spotIn = (
  world: World,
  room: string,
  config: Config,
): Place | undefined => {
  const { unitsPerTile: tile } = config
  const plan = world.rooms[room]
  const { guestDestination, interiorEntrance } = world.guestRooms[room]
  const across = Math.floor((2 * plan.width) / tile)
  const down = Math.floor((2 * plan.height) / tile)
  return Array.from({ length: across * down }, (_, i) => ({
    x: Math.round(plan.x + ((i % across) + 0.5) * (tile / 2)),
    y: Math.round(plan.y + (Math.floor(i / across) + 0.5) * (tile / 2)),
  }))
    .filter(
      (place) =>
        findRoom(world, place) === room &&
        !isStuck(place, plan, config) &&
        farBetween(place, guestDestination) >= OWN_AIR.clear * tile &&
        farBetween(place, interiorEntrance) >= OWN_AIR.clear * tile,
    )
    .toSorted(
      (one, other) =>
        farBetween(one, guestDestination) - farBetween(other, guestDestination),
    )
    .at(0)
}

const start: TownEvent["start"] = (world, state, config) => {
  const today = todayOf(state, config)
  const guest = oneOf(
    ...([state, "own air"] as const),
    freeGuests(state, true).filter(({ checksOut }) => checksOut > today),
  )
  const at = guest && spotIn(world, guest.room!, config)
  if (!at) return state
  const next = sentBack(withGuest(state, calledUp(world, guest)), [guest.id])
  return told(
    withEvents(next, { ownAir: { who: guest.id, at, since: state.step } }),
    "ownAirRuns",
  )
}

const step: TownEvent["step"] = (_, state, __, config) => {
  const ownAir = state.town?.events?.ownAir
  if (!ownAir) return state
  const { who, since } = ownAir
  const now = timeOf(state, config)
  const isThere = state.guests.some(({ id, room }) => id === who && room)
  const isLate =
    minutesIntoDay(now, config) >= OWN_AIR.until ||
    dayOf(now, config) > todayOf({ step: since }, config)
  if (isThere && !isLate) return state
  const over = withEvents(state, { ownAir: undefined })
  return isThere ? told(over, "ownAirOver") : over
}

/** In their room, and through its door. */
const talkers: TownEvent["talkers"] = (world, { town, guests }) => {
  const ownAir = town?.events?.ownAir
  const guest = guests.find(({ id }) => id === ownAir?.who)
  if (!ownAir || ownAir.isPaid || !guest?.room) return []
  if (findRoom(world, guest.place) !== guest.room) return []
  const { hallwayEntrance } = world.guestRooms[guest.room]
  return [guest.place, hallwayEntrance].map((place) => ({
    ...{ who: guest.id, place, line: "ownAirAsks", isNews: true },
  }))
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }, __, config) => {
  const ownAir = state.town?.events?.ownAir
  if (line !== "ownAirAsks" || !ownAir || ownAir.isPaid) return state
  const earned = withEarned(state, OWN_AIR.pays, todayOf(state, config))
  return withEvents(
    { ...state, earned },
    { ownAir: { ...ownAir, isPaid: true } },
  )
}

const walkedOff: TownEvent["walkedOff"] = (_, state, { line }, config) => {
  const ownAir = state.town?.events?.ownAir
  if (line !== "ownAirAsks" || !ownAir || ownAir.isPaid) return state
  const isTheirs = ({ id }: Readonly<{ id: string }>) => id === ownAir.who
  const leaves = todayOf(state, config) + 1
  const cross = minding(state, isTheirs)
  const guests = cross.guests.map((each) =>
    isTheirs(each)
      ? { ...each, checksOut: Math.min(each.checksOut, leaves) }
      : each,
  )
  return told(
    withEvents({ ...cross, guests }, { ownAir: undefined }),
    "ownAirPulled",
  )
}

export const ownAir: TownEvent = {
  id: "own-air",
  // By then one has fetched some fuel, and knows what a can is worth.
  fromDay: 3,
  comes: OWN_AIR.comes,
  may: (state) => (state.town?.tank ?? 0) >= burnsInADay(state),
  ...{ start, step, talkers, heardOut, walkedOff },
}
