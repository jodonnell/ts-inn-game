import type { Guest } from "./state"
import { roomAt, type World } from "./world"

/** How many can sleep in a bed, each on a side of their own. */
const SIDES = 2

/** Those who have slept in their rooms all night, and still do. */
const sleepersIn = ({ rooms, guestRooms }: World): readonly Guest[] =>
  Object.entries(guestRooms).flatMap(([room, { sleepers = 0 }]) => {
    if (sleepers === 0) return []
    const bed = rooms[room].fixtures.find(({ type }) => type === "bed")
    if (!bed) return []
    return Array.from({ length: Math.min(sleepers, SIDES) }, (_, side) => ({
      id: `sleeper-${room}-${side + 1}`,
      personality: "ordinary" as const,
      place: {
        x: bed.x + Math.round((bed.width * (side + 0.5)) / SIDES),
        y: bed.y + Math.round(bed.height / 2),
      },
      plan: "sleep" as const,
      room,
      asked: false,
      moved: false,
      wrong: null,
      looked: 0,
      wet: false,
      sinceMud: 0,
      waited: 0,
      unanswered: 0,
    }))
  })

/**
 * The guests who are there when a game starts: one walk-in, wet from the storm,
 * and whoever is asleep.
 */
export const openingGuests = (world: World): readonly Guest[] => [
  {
    id: "soaked-guest",
    personality: "ordinary",
    place: world.desk,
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
  ...sleepersIn(world),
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
