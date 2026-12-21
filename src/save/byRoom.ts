import type { GameState } from "@/src/sim/state"
import { middleOf, roomAt, type Place, type World } from "@/src/sim/world"

/*
 * A save keeps places by room: the room something is in, and where in it from
 * the room's top left corner. So a game goes on in the same spot of the same
 * room, wherever the room is in the inn by then.
 */

/** A place as a save keeps it. */
export type RoomPlace = Readonly<{ room: string; x: number; y: number }>

/** A place by its room, which is the one `at` is in. */
const byRoom = (world: World, place: Place, at: Place = place): RoomPlace => {
  const room = roomAt(world, at)
  const corner = world.rooms[room]
  return { room, x: place.x - corner.x, y: place.y - corner.y }
}

/** Everybody's place, and all mud's, by their room, as a save keeps them. */
export const placedByRoom = (world: World, state: GameState) => ({
  ...state,
  players: state.players.map((player) => ({
    ...player,
    place: byRoom(world, player.place),
  })),
  guests: state.guests.map((guest) => ({
    ...guest,
    place: byRoom(world, guest.place),
  })),
  // Mud is in the room its middle is in.
  mud: state.mud.map((mud) => ({
    ...mud,
    ...byRoom(world, mud, middleOf(mud)),
  })),
})

/** Where something kept by its room is in this inn. */
const inInn = <T extends RoomPlace>(world: World, { room, ...rest }: T) => {
  if (!Object.hasOwn(world.rooms, room)) {
    throw new Error(`There is no room "${room}"`)
  }
  if (!Number.isInteger(rest.x) || !Number.isInteger(rest.y)) {
    throw new Error(`No place: ${rest.x}, ${rest.y}`)
  }
  const corner = world.rooms[room]
  return { ...rest, x: corner.x + rest.x, y: corner.y + rest.y }
}

type Placed = Readonly<{ place: RoomPlace }>

/**
 * Everybody, and all mud, where they are in this inn, from the state of a save
 * that nothing has checked yet. It throws if a room isn't in this inn. All is in
 * the order it was, so the same game is always written the same.
 */
export const placedInInn =
  (world: World) => (state: Readonly<Record<string, unknown>>) => {
    const withPlace = <T extends Placed>(each: T) => ({
      ...each,
      place: inInn(world, each.place),
    })
    return {
      ...state,
      players: (state.players as readonly Placed[]).map(withPlace),
      guests: (state.guests as readonly Placed[]).map(withPlace),
      mud: (state.mud as readonly RoomPlace[]).map((each) =>
        inInn(world, each),
      ),
    }
  }
