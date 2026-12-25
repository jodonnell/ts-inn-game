import type { GameState } from "./state"
import type { World } from "./world"

/*
 * Which guest rooms are open. A closed one is boarded up, with its bathroom: nobody is
 * offered it, stays there or cleans it, and its door doesn't open. Rules about rooms that
 * anybody could have or get into ask here. Those about all that the inn has, such as its
 * linen or its keys, go by the world alone.
 */

type Closed = Pick<GameState, "closedRooms">

/** The guest rooms that are open, in the order of the world. */
export const openRoomsIn = (
  { guestRooms }: Pick<World, "guestRooms">,
  { closedRooms }: Closed,
): readonly string[] =>
  Object.keys(guestRooms).filter((room) => !closedRooms.includes(room))

/** Whether any room of the inn is a closed guest room, or the bathroom of one. */
export const isClosed = (
  { guestRooms }: Pick<World, "guestRooms">,
  { closedRooms }: Closed,
  room: string,
): boolean =>
  closedRooms.some(
    (closed) => closed === room || guestRooms[closed]?.bathroom === room,
  )
