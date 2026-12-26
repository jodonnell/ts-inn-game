import { buildWorld } from "@/src/sim/buildWorld"
import { box, type InnPlan } from "@/src/sim/world"

/* A made-up inn of one bare room, whose floor is lower than its door: see `Descent`. */

const plan: InnPlan = {
  rooms: {
    pit: {
      ...{ at: { x: 0, y: 0 }, width: 12, height: 8 },
      walls: [
        box(0, 0, 12, 1),
        box(0, 7, 12, 1),
        box(0, 1, 1, 6),
        box(11, 1, 1, 6),
      ],
      floors: [{ ...box(1, 1, 10, 6), kind: "cellar" }],
      descent: { landing: box(1, 1, 2, 2), steps: box(3, 1, 4, 2), rise: 2 },
      ...{ furniture: [], windows: [], lamps: [], doors: [], fixtures: [] },
      markers: { top: { x: 2, y: 2 } },
    },
  },
  playerStarts: [{ room: "pit", marker: "top" }],
  desk: { room: "pit", marker: "top" },
  guestRooms: {},
}
export const pitInn = buildWorld(plan)
