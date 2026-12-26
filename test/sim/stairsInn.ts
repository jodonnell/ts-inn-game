import { buildWorld } from "@/src/sim/buildWorld"
import { CONFIG } from "@/src/sim/config"
import type { InnPlan, Place, Point, RoomPlan } from "@/src/sim/world"
import { box } from "@/src/sim/world"

/*
 * A made-up inn of a cellar, a landing and an attic, each a bare room far from the others,
 * with a flight of stairs from one to the next. All of them have the same plan: the way
 * down in one corner, and the way up in the other.
 */

const STEPS = { width: 5, height: 2 }
const UP = { x: 3, y: 3 }
const DOWN = { x: 3, y: 9 }

const bare = (at: Point): RoomPlan => ({
  ...{ at, width: 14, height: 14 },
  walls: [
    box(0, 0, 14, 1),
    box(0, 13, 14, 1),
    box(0, 1, 1, 12),
    box(13, 1, 1, 12),
  ],
  floors: [{ ...box(1, 1, 12, 12), kind: "hallway" }],
  ...{ furniture: [], windows: [], lamps: [], doors: [], fixtures: [] },
  markers: { middle: { x: 10.5, y: 7 } },
})

const FLOORS = ["cellar", "landing", "attic"]

const plan: InnPlan = {
  rooms: Object.fromEntries(
    FLOORS.map((room, i) => [room, bare({ x: 0, y: i * 50 })]),
  ),
  stairs: FLOORS.slice(1).map((upper, i) => ({
    lower: { room: FLOORS[i], steps: { ...UP, ...STEPS } },
    upper: { room: upper, at: DOWN },
    rise: 2,
  })),
  playerStarts: [{ room: "cellar", marker: "middle" }],
  desk: { room: "cellar", marker: "middle" },
  guestRooms: {},
}

export const stairsInn = buildWorld(plan)

export const middleOfFloor = (room: string): Place =>
  stairsInn.rooms[room].markers.middle

export const TILE = CONFIG.unitsPerTile
