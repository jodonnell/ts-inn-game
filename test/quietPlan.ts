import type { InnPlan, RoomPlan } from "@/src/sim/world"

const MASTER = "room-1"

/** What lies on the floor there, with room for two of it in the bin */
const LIES = ["towels", "pillow", "bottle", "tray"]

/** A room as a guest left it. */
const leftBehind = (room: RoomPlan): RoomPlan => {
  const [bed] = room.fixtures
  // Where a pillow falls out of bed: on the floor to the left of it
  const besideBed = { x: bed.x - 0.9, y: bed.y + 1.9 }
  return {
    ...room,
    fixtures: room.fixtures.map((each) => ({ ...each, startsDone: false })),
    bin: { ...room.bin!, startsWith: 1 },
    litter: room.litter!.map(({ startsAway: _, ...thing }) => {
      void _
      const { kind } = thing
      return {
        ...thing,
        ...(kind === "pillow" && besideBed),
        ...(!LIES.includes(kind) && { startsAway: true as const }),
      }
    }),
  }
}

/**
 * The inn on a quiet night: nobody is asleep in it, the master bedroom is to be
 * made up, and all others are ready. The storm gets into none.
 */
export const quietOf = (plan: InnPlan): InnPlan => {
  const { rooms, guestRooms } = plan
  return {
    ...plan,
    rooms: { ...rooms, [MASTER]: leftBehind(rooms[MASTER]) },
    guestRooms: Object.fromEntries(
      Object.entries(guestRooms).map(([name, room]) => [
        name,
        { ...room, sleepers: [], closesOn: undefined },
      ]),
    ),
  }
}
