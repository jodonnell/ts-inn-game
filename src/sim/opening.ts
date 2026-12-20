import type { Guest } from "./state"
import type { World } from "./world"

/** The guests who are there when a game starts: one walk-in, wet from the storm. */
export const openingGuests = ({ desk }: World): readonly Guest[] => [
  {
    id: "soaked-guest",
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
  },
]

/**
 * Whether the bell is heard in a room: in the lobby, where the desk is, and
 * through its doors, in the manager's room and the hallway. Guest rooms are too
 * far off.
 */
export const hearsBell = (
  { maps, desk, guestRooms }: World,
  map: string,
): boolean =>
  map === desk.map ||
  (!Object.hasOwn(guestRooms, map) &&
    maps[map].doors.some(({ to }) => to.map === desk.map))
