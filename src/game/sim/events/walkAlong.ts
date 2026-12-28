import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { isUp } from "@/src/outside/combat/sim/yard/fighters"
import { TILE, type TownMap } from "@/src/outside/town/sim/place"
import { nearestTo } from "@/src/outside/town/sim/reachable"
import { ledTo, STRAY } from "@/src/outside/town/sim/stray"
import { mapOf } from "@/src/outside/town/sim/theMap"
import { middleOf, type Point } from "@/src/shared/sim/places"
import {
  MINUTES_PER_DAY,
  minutesIntoDay,
  timeOf,
  todayOf,
} from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { withEarned } from "@/src/sim/money"
import type { Guest } from "@/src/sim/state"
import type { Place, World } from "@/src/sim/world"
import { withFewer } from "../portions"
import type { WholeState } from "../state"
import { calledUp, freeGuests, minding, oneOf, sentBack } from "./guests"
import { nearFrontDoor } from "./housing"
import { told, upAndAbout, walked, withEvents, withGuest } from "./now"
import { WALK_ALONG } from "./numbers"
import type { WalkAlong } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * A guest is to be collected at the pumps, and doesn't want to go there alone. They come along with
 * whoever goes out next, at their own pace, and stay there. Nobody collects them: they are back in
 * the evening, and pay for the company. Without any they go alone, and are thirsty after it.
 */

/** Where they are to be collected, where one can stand. */
export const goalFor = (map: TownMap): Point | undefined => {
  const part = map.parts.find(({ id }) => WALK_ALONG.to.includes(id))
  if (!part) return undefined
  const { x, y, width, height } = part.area
  return nearestTo(
    map,
    middleOf(part.area),
    (at) => at.x > x && at.x < x + width && at.y > y && at.y < y + height,
  )
}

const withWalk = (
  state: WholeState,
  walk: WalkAlong,
  does: WalkAlong["does"],
): WholeState =>
  withEvents(state, { walkAlong: { ...walk, does, since: state.step } })

const start: TownEvent["start"] = (world, state, config) => {
  const today = todayOf(state, config)
  const guest = oneOf(
    ...([state, "walk along"] as const),
    freeGuests(state, true).filter(({ checksOut }) => checksOut > today),
  )
  const to = goalFor(mapOf(state.town!.map))
  if (!guest || !to || !world.wayOut || !nearFrontDoor(world, config))
    return state
  const comes = withGuest(state, calledUp(world, guest))
  return told(
    withWalk(comes, { who: guest.id, to, does: "comes", since: 0 }, "comes"),
    "walkCoat",
  )
}

/** The state with them on their way there with nobody. */
const alone = (state: WholeState, walk: WalkAlong, { room }: Guest) =>
  told(withWalk(state, walk, "alone"), "walkAlone", { room: room! })

/** The state with them in again, and what came of it. */
const returned = (
  world: World,
  state: WholeState,
  { who, does }: WalkAlong,
  guest: Guest,
  config: Config,
): WholeState => {
  const comes = { ...upAndAbout(guest), place: world.wayOut! }
  const back = withEvents(sentBack(withGuest(state, comes), [who]), {
    walkAlong: undefined,
  })
  const room = { room: guest.room! }
  if (does === "there") {
    const day = todayOf(state, config)
    const earned = withEarned(back, WALK_ALONG.pays, day)
    return told({ ...back, earned }, "walkPaid", room)
  }
  if (does === "lost")
    return told(
      minding(back, ({ id }) => id === who),
      ...(["walkLost", room] as const),
    )
  const town = withFewer(back.town!, WALK_ALONG.drinks, "water")
  return told({ ...back, town }, "walkThirsty", room)
}

/** So many steps of theirs to a place, or fewer if they are there. */
const going = (
  world: World,
  state: WholeState,
  who: string,
  goal: Place,
  many: number,
  config: Config,
): Readonly<{ state: WholeState; isThere: boolean }> => {
  let now = state
  for (let i = 0; i < many; i += 1) {
    const at = now.guests.find(({ id }) => id === who)!
    const { who: guest, doors, isThere } = walked(world, now, at, goal, config)
    now = { ...withGuest(now, guest), doors }
    if (isThere) return { state: now, isThere }
  }
  return { state: now, isThere: false }
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const walk = state.town?.events?.walkAlong
  if (!walk) return state
  const { who, does, since } = walk
  const guest = state.guests.find(({ id }) => id === who)
  if (!guest || guest.room === null)
    return withEvents(state, { walkAlong: undefined })
  /** In minutes since the midnight before they asked. */
  const minute =
    minutesIntoDay(timeOf(state, config), config) +
    (todayOf(state, config) - todayOf({ step: since }, config)) *
      MINUTES_PER_DAY
  if (does === "walks") return state
  if (guest.plan === "out")
    return minute < WALK_ALONG.back
      ? state
      : returned(world, state, walk, guest, config)
  if (does === "alone") {
    const goal = world.wayOut!
    const now = going(world, state, who, goal, many, config)
    if (!now.isThere) return now.state
    const at = now.state.guests.find(({ id }) => id === who)!
    return withGuest(now.state, { ...at, plan: "out" })
  }
  if (minute >= WALK_ALONG.until) return alone(state, walk, guest)
  const goal = nearFrontDoor(world, config)!
  const now = going(world, state, who, goal, many, config)
  return does === "comes" && now.isThere
    ? withWalk(now.state, walk, "asks")
    : now.state
}

const talkers: TownEvent["talkers"] = (_, { town, guests }) => {
  const walk = town?.events?.walkAlong
  const guest = guests.find(({ id }) => id === walk?.who)
  if (!guest) return []
  const { id: who, place } = guest
  if (walk?.does === "asks")
    return [{ who, place, line: "walkAsks", isNews: true }]
  return walk?.does === "ready"
    ? [{ who, place, line: "walkWaits", isNews: false }]
    : []
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const walk = state.town?.events?.walkAlong
  return line === "walkAsks" && walk?.does === "asks"
    ? withWalk(state, walk, "ready")
    : state
}

const walkedOff: TownEvent["walkedOff"] = (_, state, { line }) => {
  const walk = state.town?.events?.walkAlong
  const guest = state.guests.find(({ id }) => id === walk?.who)
  return line === "walkAsks" && walk?.does === "asks" && guest
    ? alone(state, walk, guest)
    : state
}

/**
 * The state while anybody is out there, with them beside whoever has just come out of the inn, and
 * with what has become of that. They are seen there only for as long as they are.
 */
export const withWalked = (world: World, state: WholeState): WholeState => {
  const { yard, town } = state
  const night = town?.night
  if (!yard || !town || !night || night.first) return state
  const { stray, ...others } = night
  const walk = town.events?.walkAlong
  if (stray) {
    if (!stray.to) return state
    if (walk?.does === "walks" && stray.isThere)
      return withWalk(state, walk, "there")
    if (walk?.does === "walks" && stray.does === "hides")
      return withWalk(state, walk, "lost")
    return walk?.does === "walks" || walk?.does === "there"
      ? state
      : { ...state, town: { ...town, night: others } }
  }
  const guest = state.guests.find(({ id }) => id === walk?.who)
  if (walk?.does !== "ready" || !guest) return state
  const [door] = mapOf(town.map).home.starts
  const isNear = Object.values(yard.fighters).some(
    (each) => isUp(each) && farBetween(each, door) < STRAY.near * TILE,
  )
  if (!isNear) return state
  const { id, look } = guest
  const comes = ledTo(door, { id, look }, state.step, walk.to)
  const out = withGuest(state, {
    ...{ ...upAndAbout(guest), plan: "out" },
    place: world.wayOut!,
  })
  return withWalk(
    { ...out, town: { ...town, night: { ...night, stray: comes } } },
    ...([walk, "walks"] as const),
  )
}

/** The state as somebody comes in while they were on their way: with them to this place, or not. */
export const afterWalk = (
  state: WholeState,
  walk: WalkAlong,
  fetched: Place | null,
  isOver: boolean,
): WholeState => {
  const guest = state.guests.find(({ id }) => id === walk.who)
  if (fetched && guest)
    return withWalk(
      withGuest(state, { ...upAndAbout(guest), place: fetched }),
      ...([walk, "ready"] as const),
    )
  return isOver ? withWalk(state, walk, "lost") : state
}

export const walkAlong: TownEvent = {
  id: "walk-along",
  // One knows the way to the pumps by then, and has something to fight with.
  fromDay: 3,
  comes: WALK_ALONG.comes,
  ...{ start, step, talkers, heardOut, walkedOff },
}
