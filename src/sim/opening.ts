import type { Guest } from "./state"
import { roomAt, type World } from "./world"

/** The guests who are there when a game starts: one walk-in, wet from the storm. */
export const openingGuests = ({ desk }: World): readonly Guest[] => [
  {
    id: "soaked-guest",
    personality: "ordinary",
    place: desk,
    plan: "wait",
    room: null,
    asked: false,
    moved: false,
    wrong: null,
    looked: 0,
    wet: true,
    sinceMud: 0,
    waited: null,
    unanswered: 0,
  },
]

/**
 * Whether the bell is heard in a room: in the lobby, where the desk is, and
 * through its doors, in the manager's room and the hallway. Guest rooms are too
 * far off.
 */
export const hearsBell = (world: World, room: string): boolean => {
  const { rooms, desk, guestRooms } = world
  const lobby = roomAt(world, desk)
  return (
    room === lobby ||
    (!Object.hasOwn(guestRooms, room) &&
      rooms[room].doors.some(({ to }) => to.room === lobby))
  )
}
