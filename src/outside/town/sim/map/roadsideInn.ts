import type { Ground } from "./ground"
import type { House, Place } from "./kinds"
import type { Part } from "./part"
import { standing } from "./things"

/*
 * All that is south of the town: the highway, the inn's parking lot and the inn, from their own
 * north-west corner. It is only a stand-in, as plain as can be, until the real ones are there,
 * and it has their road, their lot and their front door where they will be.
 */

const EXTENT = { width: 128, depth: 36 }
/** From west to east, right along the south of the town. */
export const HIGHWAY = { x: 0, y: 1.4, width: EXTENT.width, depth: 8 }
export const LOT = { x: 27, y: 10.6, width: 73, depth: 5.4 }
const YARD = { x: 80, y: 16, width: 20, depth: 7.5 }
const INN = { x: 78, y: 23.5, width: 22, depth: 9 }
const DOOR = 88

const houses: readonly House[] = [
  {
    ...{ ...INN, id: "roadInn", isShut: true },
    openings: [
      { side: "north", at: DOOR - INN.x, wide: 2, is: "door" },
      ...[1.5, 6, 13, 17.5].map((at) => ({
        ...{ side: "south" as const, at, wide: 2, is: "window" as const },
      })),
    ],
  },
]

const things = standing([
  ["woods", 0, 0, 12, 10.4],
  ["woods", 124, 0, 4, 10.4],
  ["woods", 0, 10.4, 27, 25.6],
  ["woods", 100, 10.4, 28, 25.6],
  ["woods", 27, 16, 51, 20],
  ["woods", 78, 32.6, 22, 3.4],
  ["barrier", 123, 0.2, 0.8, 3, "e"],
  ["barrier", 123, 3.6, 0.8, 3, "e"],
  ["barrier", 123, 7, 0.8, 3, "e"],
  ["patrolCar", 119, 2.6, 1.9, 3.9, "e"],
  // One that never got out of town, across all of the highway
  ["trailer", 26, 0.2, 2.8, 6, "e"],
  ["truckCab", 26.4, 6.4, 4.6, 2.6],
  // Cover on the way over
  ["car", 58, 2.4, 3.8, 1.8],
  ["van", 74, 6, 4.4, 2],
  ["car", 96, 3, 3.8, 1.8],
  ["car", 42, 11.6, 1.9, 3.9, "n"],
  ["car", 70, 11.4, 1.9, 3.9, "s"],
  ["car", 96, 17.6, 1.9, 3.9, "s"],
  ["streetlight", 57.8, 11, 0.4, 0.4],
  ["streetlight", 80.8, 11, 0.4, 0.4],
  ["streetlight", 98.6, 11.4, 0.4, 0.4],
  ...[42, 64, 86, 108].map((x) => ["telephonePole", x, 9.9, 0.4, 0.4] as const),
])

const ground: readonly Ground[] = [
  { x: 0, y: 0, width: EXTENT.width, depth: 10.8, is: "gravel" },
  { ...HIGHWAY, is: "asphalt" },
  { ...LOT, is: "asphalt" },
  { ...YARD, is: "asphalt" },
  { x: DOOR - 1.5, y: INN.y - 1.4, width: 5, depth: 1.4, is: "slabs" },
]

const places: readonly Place[] = [
  {
    ...{ id: "innLot", danger: 0, at: { x: DOOR + 1, y: 20 } },
    area: { x: 27, y: 10.8, width: 73, depth: 12.7 },
  },
  {
    ...{ id: "highway", danger: 1, at: { x: 70, y: 5 } },
    area: { x: 12, y: 0, width: 112, depth: 10.8 },
  },
]

export const SOUTH_PART: Part = {
  ...{ houses, things, ground, places },
  posts: [{ id: "highway", kind: "runner", x: 40, y: 5 }],
}
export const SOUTH = {
  size: EXTENT,
  /** Whoever is in here is through the inn's door, */
  door: { x: DOOR, y: INN.y - 1.1, width: 2, depth: 1.1 },
  /** and here they begin. */
  starts: [
    { x: DOOR + 0.4, y: INN.y - 2.3 },
    { x: DOOR + 1.6, y: INN.y - 2.3 },
  ],
}
