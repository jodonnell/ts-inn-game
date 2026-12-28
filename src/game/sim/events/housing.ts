import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { welcomeFromTown } from "@/src/sim/arrivals"
import { putInLobby } from "@/src/sim/bringing"
import type { Config } from "@/src/sim/config"
import { middleOf } from "@/src/shared/sim/places"
import { isReadyToGive } from "@/src/sim/freeRooms"
import type { Guest } from "@/src/sim/state"
import { setOff } from "@/src/sim/talking"
import { isStuck } from "@/src/sim/walking"
import { frontDoorOf } from "@/src/sim/ways"
import { findRoom, roomAt, type Place, type World } from "@/src/sim/world"
import { offering } from "../barter"
import type { WholeState } from "../state"
import { STANDS } from "./numbers"

/* Those whom an event brings in to ask for a room: where they stand, and how they get one. */

/** All places in the lobby where one can stand, in the middle of each tile. */
export const standingRoom = (
  world: World,
  config: Config,
): readonly Place[] => {
  const { unitsPerTile: tile } = config
  const lobby = world.rooms[roomAt(world, world.desk)]
  const across = Math.floor(lobby.width / tile)
  return Array.from(
    { length: across * Math.floor(lobby.height / tile) },
    (_, i) => ({
      x: Math.round(lobby.x + ((i % across) + 0.5) * tile),
      y: Math.round(lobby.y + (Math.floor(i / across) + 0.5) * tile),
    }),
  ).filter(
    (place) =>
      world.rooms[findRoom(world, place) ?? ""] === lobby &&
      !isStuck(place, lobby, config),
  )
}

/** Near the front door, but so far from it that E is still for the door there. */
export const nearFrontDoor = (
  world: World,
  config: Config,
): Place | undefined => {
  const door = frontDoorOf(world)
  if (!door) return undefined
  const far = (place: Place) => farBetween(middleOf(door), place)
  return standingRoom(world, config)
    .filter((place) => far(place) >= STANDS.fromDoor * config.unitsPerTile)
    .toSorted((one, other) => far(one) - far(other))
    .at(0)
}

const known = new WeakMap<World, readonly Place[]>()

/** Where the two stand in the lobby: out of the way of who queues, and apart. */
export const standsIn = (world: World, config: Config): readonly Place[] => {
  const before = known.get(world)
  if (before) return before
  const { unitsPerTile: tile } = config
  const { desk } = world
  const lobby = world.rooms[roomAt(world, desk)]
  const all = standingRoom(world, config)
    .filter(
      (place) =>
        place.y >= desk.y - STANDS.fromDesk * tile &&
        farBetween(place, desk) >= STANDS.fromDesk * tile &&
        lobby.doors.every(
          (door) => farBetween(middleOf(door), place) >= STANDS.fromDoor * tile,
        ),
    )
    .toSorted((one, other) => farBetween(one, desk) - farBetween(other, desk))
  const [first] = all
  // Near enough to be cross with each other
  const second = all
    .filter((place) => farBetween(place, first) >= STANDS.apart * tile)
    .toSorted((one, other) => farBetween(one, first) - farBetween(other, first))
    .at(0)
  const both = second ? [first, second] : []
  known.set(world, both)
  return both
}

/** A room that is ready, and whose key is at hand. */
export const roomFor = (world: World, state: WholeState): string | undefined =>
  Object.keys(world.guestRooms).find((room) => {
    const key = state.keys[room]
    const isAtHand =
      key === "rack" || (typeof key === "object" && key.kind === "player")
    return isAtHand && isReadyToGive(world, state, room)
  })

/** The state with somebody as a guest of the inn, who has the key to a room and goes there. */
export const movedIn = (
  world: World,
  state: WholeState,
  { look, place }: Pick<Guest, "look" | "place">,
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
