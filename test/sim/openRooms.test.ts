import { expect, it } from "vitest"
import { isClosed, roomsToGiveIn } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"

const rooms = Object.keys(world.guestRooms)
/** On the first day, on which the storm gets in nowhere. */
const open = (closedRooms: readonly string[]) => ({
  ...{ step: 0, playFrom: 0, stormHit: {}, kitchen: null, closedRooms },
})

/** With the kitchen open too. */
const bought = (closedRooms: readonly string[]) => ({
  ...{ ...open(closedRooms), kitchen: { opensOn: 0 } },
})

it("lists the guest rooms that are open and can be given, in their order", () => {
  expect(roomsToGiveIn(world, open([]))).toEqual(rooms)
  const [first, second, ...others] = rooms
  expect(roomsToGiveIn(world, open([second]))).toEqual([first, ...others])
  expect(roomsToGiveIn(world, open(rooms))).toEqual([])
})

it.each(rooms)(
  "closes the bathroom of %s with it, and nothing else",
  (room) => {
    const shutWith = (closedRooms: readonly string[]) =>
      Object.keys(world.rooms).filter((each) =>
        isClosed(world, bought(closedRooms), each),
      )
    // The cellar's door is stuck on that day.
    const before = shutWith([])
    const closed = shutWith([room]).filter((each) => !before.includes(each))
    const { bathroom } = world.guestRooms[room]
    expect(new Set(closed)).toEqual(new Set([room, bathroom]))
  },
)
