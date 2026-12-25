import type { InnPlan, RoomPlan } from "@/src/sim/world"

const MASTER = "room-1"

/** On the floor to the left of it, where a pillow falls out of bed */
const besideBed = ({ fixtures: [bed] }: RoomPlan) => ({
  x: bed.x - 0.9,
  y: bed.y + 1.9,
})

/**
 * A room as another is as a game starts: just as unmade, or as ready. The same things
 * lie there, in places of its own, as one may be larger than the other.
 */
const asIn = (room: RoomPlan, other: RoomPlan): RoomPlan => ({
  ...room,
  // The same in every game
  litter: other.litter?.map(({ startsAway, ...thing }) => {
    const starts = other.strewn && ["bottle", "tray"].includes(thing.kind)
    const own = room.litter!.find(({ kind }) => kind === thing.kind)!
    const { x, y } = thing.kind === "pillow" ? besideBed(room) : own
    return {
      ...{ ...thing, x, y, landsAt: own.landsAt },
      ...(startsAway && !starts && { startsAway }),
    }
  }),
  strewn: undefined,
  bin: room.bin && { ...room.bin, startsWith: other.bin!.startsWith },
  fixtures: room.fixtures.map((fixture, i) => ({
    ...fixture,
    startsDone: other.fixtures[i].startsDone,
  })),
})

/**
 * The inn on a quiet night: nobody is asleep in it, the master bedroom is to be
 * made up, and all others are ready. None is reserved, and the storm gets into none.
 */
export const quietOf = (plan: InnPlan): InnPlan => {
  const { rooms, guestRooms } = plan
  const toMakeUp = Object.keys(guestRooms).find((room) =>
    rooms[room].litter?.some(({ startsAway }) => !startsAway),
  )!
  return {
    ...plan,
    rooms: {
      ...rooms,
      [toMakeUp]: asIn(rooms[toMakeUp], rooms[MASTER]),
      [MASTER]: asIn(rooms[MASTER], rooms[toMakeUp]),
    },
    guestRooms: Object.fromEntries(
      Object.entries(guestRooms).map(([name, room]) => [
        name,
        {
          ...{ ...room, sleepers: [] },
          ...{ reservedOn: undefined, closesOn: undefined },
        },
      ]),
    ),
  }
}
