import { chance } from "@/src/outside/combat/sim/yard/chance"
import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { welcomeFromTown } from "@/src/sim/arrivals"
import { putInLobby } from "@/src/sim/bringing"
import { MINUTES_PER_DAY } from "@/src/sim/clock"
import type { Config } from "@/src/sim/config"
import { middleOf } from "@/src/shared/sim/places"
import { isFull, isReadyToGive } from "@/src/sim/freeRooms"
import { setOff } from "@/src/sim/talking"
import { isStuck } from "@/src/sim/walking"
import { insideFrontDoor } from "@/src/sim/ways"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import type { WholeState } from "../state"
import type { EventLineId } from "./lines"
import { offering } from "../barter"
import { gained, told, walked, withEvents } from "./now"
import { TWO_GROUPS } from "./numbers"
import type { Group, TwoGroups } from "./state"
import type { TownEvent } from "./townEvent"

/*
 * Two groups come in at once, each with somebody who speaks for it. They won't sleep under one
 * roof, however many rooms there are, and each has something that the inn could do with. Who is
 * heard out gets a room, and the others are seen no more.
 */

/** What each says goes by what they offer. */
const ASKS: Readonly<Record<(typeof TWO_GROUPS.offers)[number], EventLineId>> =
  {
    fuel: "bedForFuel",
    food: "bedForFood",
    medicine: "bedForMedicine",
    metal: "bedForMetal",
  }

const known = new WeakMap<World, readonly Place[]>()

/** Where the two stand in the lobby: out of the way of who queues, and apart. */
const standsIn = (world: World, config: Config): readonly Place[] => {
  const before = known.get(world)
  if (before) return before
  const { unitsPerTile: tile } = config
  const { desk } = world
  const lobby = world.rooms[roomAt(world, desk)]
  const across = Math.floor(lobby.width / tile)
  const all = Array.from(
    { length: across * Math.floor(lobby.height / tile) },
    (_, i) => ({
      x: Math.round(lobby.x + ((i % across) + 0.5) * tile),
      y: Math.round(lobby.y + (Math.floor(i / across) + 0.5) * tile),
    }),
  )
    .filter(
      (place) =>
        world.rooms[findRoom(world, place) ?? ""] === lobby &&
        !isStuck(place, lobby, config) &&
        place.y >= desk.y - TWO_GROUPS.fromDesk * tile &&
        farBetween(place, desk) >= TWO_GROUPS.fromDesk * tile &&
        lobby.doors.every(
          (door) =>
            farBetween(middleOf(door), place) >= TWO_GROUPS.fromDoor * tile,
        ),
    )
    .toSorted((one, other) => farBetween(one, desk) - farBetween(other, desk))
  const [first] = all
  // Near enough to be cross with each other
  const second = all
    .filter((place) => farBetween(place, first) >= TWO_GROUPS.apart * tile)
    .toSorted((one, other) => farBetween(one, first) - farBetween(other, first))
    .at(0)
  const both = second ? [first, second] : []
  known.set(world, both)
  return both
}

const roomFor = (world: World, state: WholeState): string | undefined =>
  Object.keys(world.guestRooms).find((room) => {
    const key = state.keys[room]
    const isAtHand =
      key === "rack" || (typeof key === "object" && key.kind === "player")
    return isAtHand && isReadyToGive(world, state, room)
  })

const start: TownEvent["start"] = (world, state, config) => {
  if (
    !world.wayOut ||
    standsIn(world, config).length === 0 ||
    isFull(world, state.guests, state)
  )
    return state
  const { step, guests, town } = state
  const drawn = <T>(what: string, all: readonly T[]) =>
    all.toSorted(
      (one, other) =>
        chance(town!.seed, `${what} ${String(one)}`, step, 1000) -
        chance(town!.seed, `${what} ${String(other)}`, step, 1000),
    )
  const looks = Array.from({ length: TWO_GROUPS.looks }, (_, i) => i + 1)
  const isThere = (look: number) => guests.some((each) => each.look === look)
  const [free, taken] = [
    looks.filter((look) => !isThere(look)),
    looks.filter(isThere),
  ]
  const who = [...drawn("look", free), ...drawn("look", taken)]
  const what = drawn("offers", TWO_GROUPS.offers)
  const door = insideFrontDoor(world) ?? world.wayOut
  const ones = [0, 1].map((i): Group => ({
    ...{ id: `group-${i + 1}`, look: who[i], offers: what[i] },
    place: door,
  }))
  return told(
    withEvents(state, { twoGroups: { ones, does: "come", since: step } }),
    "bedsTwo",
  )
}

const leaving = (state: WholeState, twoGroups: TwoGroups): WholeState =>
  withEvents(state, {
    twoGroups: { ...twoGroups, does: "goes", since: state.step },
  })

/** All of them a step nearer to where they go, without who is gone. */
const goingOn = (
  world: World,
  state: WholeState,
  twoGroups: TwoGroups,
  config: Config,
): WholeState => {
  const isGoing = twoGroups.does === "goes"
  const stands = standsIn(world, config)
  let { doors } = state
  let areThere = true
  const ones = twoGroups.ones.flatMap((one, i): readonly Group[] => {
    const goal = isGoing ? world.wayOut! : stands[i]
    const next = walked(world, { ...state, doors }, one, goal, config)
    doors = next.doors
    areThere &&= next.isThere
    return isGoing && next.isThere ? [] : [next.who]
  })
  const isAsking = twoGroups.does === "come" && areThere
  return withEvents(
    { ...state, doors },
    {
      twoGroups:
        ones.length === 0
          ? undefined
          : {
              ...{ ...twoGroups, ones },
              ...(isAsking && { does: "ask" as const, since: state.step }),
            },
    },
  )
}

const step: TownEvent["step"] = (world, state, many, config) => {
  const twoGroups = state.town?.events?.twoGroups
  if (!twoGroups) return state
  const { does, since } = twoGroups
  const most = (TWO_GROUPS.waits * config.stepsPerDay) / MINUTES_PER_DAY
  const isTired = does === "ask" && state.step - since >= most
  if (does !== "goes" && (isTired || isFull(world, state.guests, state)))
    return told(leaving(state, twoGroups), "bedsBothGo")
  let now = state
  for (let i = 0; i < many; i += 1) {
    const all = now.town?.events?.twoGroups
    if (!all || all.does === "ask") break
    now = goingOn(world, now, all, config)
  }
  return now
}

const talkers: TownEvent["talkers"] = (world, state) => {
  const twoGroups = state.town?.events?.twoGroups
  if (twoGroups?.does !== "ask") return []
  const isReady = roomFor(world, state) !== undefined
  return twoGroups.ones.map(({ id: who, place, offers }) => ({
    ...{ who, place, isNews: true },
    line: isReady ? ASKS[offers] : "bedNotReady",
  }))
}

/** The state with one of them as a guest of the inn, who has the key to a room and goes there. */
const movedIn = (
  world: World,
  state: WholeState,
  { look, place }: Group,
  room: string,
  config: Config,
): WholeState => {
  const came = { ...state, ...welcomeFromTown(world, state, look, config) }
  const guest = came.guests.at(-1)!
  // What they have with them stays in the lobby until it is brought up, as everybody's does.
  const luggage = Object.entries(came.luggage).reduce(
    (all, [id, at]) =>
      at.kind === "carried" && at.by === guest.id
        ? putInLobby(world, all, id, config)
        : all,
    came.luggage,
  )
  // What they gave is for the room, as with anybody at the desk: see barter.ts.
  const paid = offering(setOff(guest), "given")
  const settled = { ...paid, place, room, moved: false, waited: 0 }
  return {
    ...{ ...came, luggage },
    guests: [...came.guests.slice(0, -1), settled],
    keys: { ...came.keys, [room]: { kind: "guest", id: guest.id } },
  }
}

const heardOut: TownEvent["heardOut"] = (world, state, talk, _, config) => {
  const twoGroups = state.town?.events?.twoGroups
  const room = roomFor(world, state)
  const one = twoGroups?.ones.find(({ id }) => id === talk.who)
  // Somebody else may have said yes to the others just before.
  if (
    twoGroups?.does !== "ask" ||
    !one ||
    !room ||
    talk.line !== ASKS[one.offers]
  )
    return state
  const housed = movedIn(world, state, one, room, config)
  const others = twoGroups.ones.filter((each) => each !== one)
  const town = gained(housed.town!, one.offers)
  return told(
    leaving({ ...housed, town }, { ...twoGroups, ones: others }),
    "bedsGiven",
    {
      what: one.offers,
    },
  )
}

export const twoGroups: TownEvent = {
  id: "two-groups",
  fromDay: 1,
  comes: TWO_GROUPS.comes,
  ...{ start, step, talkers, heardOut },
}
