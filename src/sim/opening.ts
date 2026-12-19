import type { GameState, Guest } from "./state"
import type { World } from "./world"

/** The guests who are there when a game starts: one walk-in, wet from the storm. */
export const openingGuests = ({ desk }: World): readonly Guest[] => [
  {
    id: "soaked-guest",
    place: desk,
    plan: "wait",
    room: null,
    moved: false,
    looked: 0,
    wet: true,
    sinceMud: 0,
  },
]

/**
 * How many times the bell at the desk has rung. It rings for the opening guest
 * as the game's first step runs, so the step says it all.
 *
 * A screen plays the bell when this is higher than in the state it had before,
 * and stays quiet for the first state it is given. So states can be late or
 * skipped, and loading a game or coming back to it doesn't ring again. Every
 * screen in a new game must be given `createGame`'s own state first, and never
 * a state older than the one it has.
 */
export const bellRings = ({ step }: Pick<GameState, "step">): number =>
  step > 0 ? 1 : 0

/**
 * Whether the bell is heard in a room: at the desk, and through the door of the
 * manager's room, which is right beside it. Guest rooms are too far off.
 */
export const hearsBell = (
  { maps, desk, guestRooms }: World,
  map: string,
): boolean =>
  map === desk.map ||
  (!Object.hasOwn(guestRooms, map) &&
    maps[map].doors.some(({ to }) => to.map === desk.map))
