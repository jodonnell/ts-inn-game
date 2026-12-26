import { buildWorld } from "@/src/sim/buildWorld"
import { box, type InnPlan } from "@/src/sim/world"

/*
 * A made-up inn of a hall and a pit, whose floor is lower than the door between them: see
 * `Descent`. That door is in the front wall of the hall and the back wall of the pit.
 */

const plan: InnPlan = {
  rooms: {
    hall: {
      ...{ at: { x: 0, y: 0 }, width: 12, height: 6 },
      walls: [
        box(0, 0, 12, 1),
        box(0, 5, 12, 1),
        box(0, 1, 1, 4),
        box(11, 1, 1, 4),
      ],
      floors: [{ ...box(1, 1, 10, 4), kind: "hallway" }],
      ...{ furniture: [], windows: [], lamps: [], fixtures: [] },
      markers: { door: { x: 2, y: 3.4 } },
      doors: [
        {
          ...box(1, 4, 2, 1),
          ...{ facing: "north", to: { room: "pit", marker: "top" } },
        },
      ],
    },
    pit: {
      ...{ at: { x: 0, y: 5 }, width: 12, height: 8 },
      walls: [
        box(0, 0, 12, 1),
        box(0, 7, 12, 1),
        box(0, 1, 1, 6),
        box(11, 1, 1, 6),
      ],
      floors: [{ ...box(1, 1, 10, 6), kind: "cellar" }],
      descent: { landing: box(1, 1, 2, 2), steps: box(3, 1, 4, 2), rise: 2 },
      junk: [{ ...box(9, 4, 1, 1), id: "old-chair", kind: "chair" }],
      stuckDoor: { ...box(8, 6, 2, 1), facing: "north" },
      ...{ furniture: [], windows: [], fixtures: [] },
      lamps: [{ x: 8.5, y: 1, facing: "south", kind: "bare" }],
      markers: { top: { x: 2, y: 2 } },
      doors: [{ ...box(1, 1, 2, 1), to: { room: "hall", marker: "door" } }],
    },
  },
  playerStarts: [{ room: "pit", marker: "top" }],
  desk: { room: "pit", marker: "top" },
  cellar: "pit",
  guestRooms: {},
}
export const pitInn = buildWorld(plan)
