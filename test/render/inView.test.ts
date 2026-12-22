import { describe, expect, it } from "vitest"
import { setsInView } from "@/src/render/inView"
import { roomsInView } from "@/src/sim/doors"
import { innWorld } from "@/src/sim/rooms"

const allShut = Object.fromEntries(
  Object.values(innWorld.rooms).flatMap(({ doors }) =>
    doors.map(({ id }) => [id, false]),
  ),
)
const opened = (...ids: string[]) => ({
  ...allShut,
  ...Object.fromEntries(ids.map((id) => [id, true])),
})

describe("the rooms in view", () => {
  it("are only one's own while every door is shut", () => {
    expect(roomsInView(innWorld, allShut, "hallway")).toEqual(["hallway"])
  })

  it("are one's own first, and every room an open door joins to it", () => {
    const doors = opened("hallway/room-3", "hallway/lobby")
    expect(roomsInView(innWorld, doors, "hallway")).toEqual([
      ...["hallway", "room-3", "lobby"],
    ])
    expect(roomsInView(innWorld, doors, "room-3")).toEqual([
      ...["room-3", "hallway"],
    ])
  })

  it("leave out a room that is joined only to a room beyond", () => {
    const doors = opened("hallway/lobby", "lobby/manager-room")
    expect(roomsInView(innWorld, doors, "hallway")).toEqual([
      ...["hallway", "lobby"],
    ])
  })

  it("are at most each room with every room beside it", () => {
    expect(setsInView(innWorld)).toContainEqual([
      ...["hallway", "room-5", "room-3", "room-1", "room-4", "room-2"],
      ...["supply-closet", "lobby"],
    ])
    // One for each room
    expect(setsInView(innWorld)).toHaveLength(
      Object.keys(innWorld.rooms).length,
    )
  })
})
