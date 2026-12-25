import { expect, it } from "vitest"
import { isClosed, openRoomsIn } from "@/src/sim/openRooms"
import { innWorld as world } from "@/src/sim/rooms"

const rooms = Object.keys(world.guestRooms)

it("lists the guest rooms that are open, in their order", () => {
  expect(openRoomsIn(world, { closedRooms: [] })).toEqual(rooms)
  const [first, second, ...others] = rooms
  expect(openRoomsIn(world, { closedRooms: [second] })).toEqual([
    first,
    ...others,
  ])
  expect(openRoomsIn(world, { closedRooms: rooms })).toEqual([])
})

it.each(rooms)(
  "closes the bathroom of %s with it, and nothing else",
  (room) => {
    const closed = Object.keys(world.rooms).filter((each) =>
      isClosed(world, { closedRooms: [room] }, each),
    )
    const { bathroom } = world.guestRooms[room]
    expect(new Set(closed)).toEqual(new Set([room, bathroom]))
  },
)
