import { innPlan } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import {
  buildWorld,
  middleOf,
  roomAt,
  type Place,
  type Point,
  type World,
} from "@/src/sim/world"

/** The inn with its rooms as they are, but where these say, in tiles. */
export const innWith = (at: Readonly<Record<string, Point>>): World =>
  buildWorld({
    ...innPlan,
    rooms: Object.fromEntries(
      Object.entries(innPlan.rooms).map(([name, room]) => [
        name,
        { ...room, at: at[name] ?? room.at },
      ]),
    ),
  })

/** The inn with every room in it moved by so many tiles. */
export const innMovedBy = ({ x, y }: Point): World =>
  innWith(
    Object.fromEntries(
      Object.entries(innPlan.rooms).map(([name, room]) => [
        name,
        { x: room.at.x + x, y: room.at.y + y },
      ]),
    ),
  )

/** Where each room was at version 4, the last that kept places in the inn. */
export const AT_VERSION_4: Readonly<Record<string, Point>> = {
  lobby: { x: 34, y: 9 },
  hallway: { x: 0, y: 10 },
  "room-1": { x: 0, y: 0 },
  "room-2": { x: 17, y: 0 },
  "manager-room": { x: 34, y: 3 },
}

/**
 * The inn as it was at version 4, as far as places go: the same rooms, and
 * where they were then.
 */
export const innOfVersion4 = innWith(AT_VERSION_4)

/** Every door of an inn, closed. */
export const closedDoorsOf = ({ rooms }: World): GameState["doors"] =>
  Object.fromEntries(
    Object.values(rooms).flatMap(({ doors }) =>
      doors.map(({ id }) => [id, false]),
    ),
  )

/**
 * The same game in another inn, with everybody and all mud in the same spot of
 * the same room. Mud is in the room its middle is in. The doors are the other
 * inn's: those it has that the game didn't are closed.
 */
export const movedInto = (
  from: World,
  to: World,
  state: GameState,
): GameState => {
  const moved = <T extends Place>(thing: T, at: Point = thing): T => {
    const room = roomAt(from, at)
    const [was, is] = [from.rooms[room], to.rooms[room]]
    return { ...thing, x: thing.x - was.x + is.x, y: thing.y - was.y + is.y }
  }
  return {
    ...state,
    doors: Object.fromEntries(
      Object.keys(closedDoorsOf(to)).map((id) => [
        id,
        state.doors[id] === true,
      ]),
    ),
    players: state.players.map((player) => ({
      ...player,
      place: moved(player.place),
    })),
    guests: state.guests.map((guest) => ({
      ...guest,
      place: moved(guest.place),
    })),
    mud: state.mud.map((mud) => moved(mud, middleOf(mud))),
  }
}
