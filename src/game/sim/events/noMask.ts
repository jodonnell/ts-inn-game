import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import type { LootId } from "@/src/outside/town/sim/place"
import { dayOf, minutesIntoDay, timeOf } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import type { Guest } from "@/src/sim/state"
import { insideFrontDoor } from "@/src/sim/ways"
import {
  findRoom,
  isInStreet,
  placeOf,
  roomAt,
  type Place,
  type World,
} from "@/src/sim/world"
import { lobbySeats } from "../places"
import type { WholeState } from "../state"
import { takenOut } from "../storeroom"
import { told, walked, withEvents } from "./now"
import { NO_MASK } from "./numbers"
import { towardsWall } from "./wall"
import { ODD, type NoMask } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * Somebody stands outside the front door without a mask, and has no money. Let in, they are
 * odd until the evening, and then themselves again. Left there, they are gone by then.
 */

/** Outside the front door, where one stands who comes to it. */
const outsideDoor = (world: World): Place | null => {
  const inside = insideFrontDoor(world)
  if (!inside || !world.wayOut) return null
  const street = roomAt(world, world.wayOut)
  const door = world.rooms[roomAt(world, inside)].doors.find(
    ({ to }) => to.room === street,
  )
  return door ? placeOf(world.rooms, door.to) : null
}

/** The guest in the lobby whom they call by name, if there is one. */
export const namedBy = (
  world: World,
  guests: readonly Guest[],
  { place }: Pick<NoMask, "place">,
): Guest | undefined => {
  const lobby = roomAt(world, world.desk)
  return guests
    .filter((each) => findRoom(world, each.place) === lobby)
    .toSorted(
      (one, other) =>
        farBetween(one.place, place) - farBetween(other.place, place),
    )[0]
}

/** Where they do each odd thing. */
const goalFor = (
  world: World,
  { guests, town }: WholeState,
  who: NoMask,
  config: Config,
): Omit<ReturnType<typeof towardsWall>, "before"> => {
  const seats = lobbySeats(world)
  switch (who.odd) {
    case "wall":
      return towardsWall(
        ...([world, who.place, [town!.seed, who.since], config] as const),
      )
    case "names": {
      const named = namedBy(world, guests, who)
      const seat = seats.find(({ id }) => id === named?.seat)
      if (seat) return { goal: seat.beside, isLast: true }
      break
    }
    default:
  }
  return { goal: seats[0]?.beside ?? world.desk, isLast: true }
}

const start: TownEvent["start"] = (world, state) => {
  const place = outsideDoor(world)
  if (!place) return state
  const { seed } = state.town!
  const { step } = state
  const looks = Array.from({ length: NO_MASK.looks }, (_, i) => i + 1)
  const free = looks.filter((look) =>
    state.guests.every((guest) => guest.look !== look),
  )
  const pick = <T>(what: string, all: readonly T[]) =>
    all[chance(seed, what, step, all.length)]
  const who: NoMask = {
    ...{ id: "no-mask", place, does: "waits", since: step },
    look: pick("look", free.length > 0 ? free : looks),
    gift: pick<LootId>("gift", NO_MASK.gifts),
  }
  return told(withEvents(state, { noMask: who }), "noMaskKnocks")
}

/** The state with what they give among the stores, and them on their way out. */
const withGift = (state: WholeState, who: NoMask): WholeState => {
  const town = state.town!
  const { [who.gift]: many } = town.stock
  const { isThere: _, ...rest } = who
  void _
  return withEvents(
    {
      ...state,
      town: { ...town, stock: { ...town.stock, [who.gift]: many + 1 } },
    },
    { noMask: { ...rest, does: "leaves" } },
  )
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const who = state.town?.events?.noMask
  if (!who) return state
  const now = timeOf(state, config)
  const minute = minutesIntoDay(now, config)
  const isOver =
    dayOf(now, config) !== dayOf(timeOf({ step: who.since }, config), config)
  const isGone = () => withEvents(state, { noMask: undefined })
  if (isOver) return isGone()
  const goTo = (each: NoMask, goal: Place) =>
    walked(world, state, each, goal, config)
  switch (who.does) {
    case "waits":
      return minute >= NO_MASK.gone ? isGone() : state
    case "leaves": {
      const { who: next, doors, isThere } = goTo(who, world.wayOut!)
      // Nobody sees them go while all sleep.
      if (isThere || many > 1) return isGone()
      return withEvents({ ...state, doors }, { noMask: next })
    }
    case "isWell": {
      if (minute >= NO_MASK.leaves)
        return told(withGift(state, who), "noMaskLeft", { what: who.gift })
      if (who.isThere) return state
      const goal = insideFrontDoor(world)!
      const { who: next, doors, isThere } = goTo(who, goal)
      return withEvents(
        { ...state, doors },
        { noMask: { ...next, ...(isThere && { isThere }) } },
      )
    }
    case "isOdd": {
      const { odd: _, isThere: __, ...rest } = who
      void [_, __]
      if (minute >= NO_MASK.isWell)
        return withEvents(state, { noMask: { ...rest, does: "isWell" } })
      const turn = Math.floor((state.step - who.since) / NO_MASK.lasts)
      const odd = ODD[turn % ODD.length]
      const does = { ...rest, odd }
      const { goal, isLast } = goalFor(world, state, does, config)
      const { who: next, doors, isThere } = goTo(does, goal)
      return withEvents(
        { ...state, doors },
        { noMask: { ...next, ...(isThere && isLast && { isThere }) } },
      )
    }
  }
}

/** Without a mask, whom one hears through the door from inside. */
const talkers: TownEvent["talkers"] = (world, { town }) => {
  const who = town?.events?.noMask
  if (!who || who.does === "leaves") return []
  const { id, place, does } = who
  if (does === "waits") {
    const said = { who: id, line: "noMaskAsks", isNews: true } as const
    const inside = insideFrontDoor(world)
    return [{ ...said, place }, ...(inside ? [{ ...said, place: inside }] : [])]
  }
  // Not from outside, as they are still on their way in.
  if (isInStreet(world, place)) return []
  return does === "isWell"
    ? [{ who: id, place, line: "noMaskThanks", isNews: true }]
    : [{ who: id, place, line: "noMaskIsOdd", isNews: false }]
}

const heardOut: TownEvent["heardOut"] = (_, state, { line }) => {
  const who = state.town?.events?.noMask
  if (line === "noMaskThanks" && who?.does === "isWell")
    return withGift(state, who)
  if (line !== "noMaskAsks" || who?.does !== "waits") return state
  const town = takenOut(state.town!, "water") ?? state.town!
  return withEvents(
    { ...state, town },
    { noMask: { ...who, does: "isOdd", since: state.step } },
  )
}

export const noMask: TownEvent = {
  id: "no-mask",
  fromDay: 1,
  comes: NO_MASK.comes,
  ...{ start, step, talkers, heardOut },
}
