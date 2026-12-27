import type { Ground } from "./ground"
import type { House, Place } from "./kinds"
import { HIGHWAY } from "./roadsideTown"
import { standing } from "./things"

/*
 * All that is south of the town: the highway, the inn's parking lot and the inn. It is only a
 * stand-in, as plain as can be, until the real ones are there, and it is kept apart from
 * the town for them to take its place.
 */

const LOT = { x: 14, y: HIGHWAY.y + HIGHWAY.depth, width: 36, depth: 10 }
const INN = { x: 22, y: LOT.y + LOT.depth + 1, width: 20, depth: 8 }
const DOOR = INN.x + 9
const BEYOND = LOT.x + LOT.width
const DEEP = 20

const houses: readonly House[] = [
  {
    ...{ ...INN, id: "roadInn", isShut: true },
    openings: [
      { side: "north", at: DOOR - INN.x, wide: 2, is: "door" },
      ...[1.5, 6, 12, 16.5].map((at) => ({
        ...{ side: "south" as const, at, wide: 2, is: "window" as const },
      })),
    ],
  },
]

const things = standing([
  ["woods", 0, HIGHWAY.y, 5, HIGHWAY.depth],
  ["woods", 61, HIGHWAY.y, 3, HIGHWAY.depth],
  ["woods", 0, LOT.y, LOT.x, DEEP],
  ["woods", BEYOND, LOT.y, 64 - BEYOND, DEEP],
  ["woods", LOT.x, LOT.y + LOT.depth, INN.x - LOT.x, 10],
  ["woods", INN.x + INN.width, LOT.y + LOT.depth, 8, 10],
  ["woods", INN.x, INN.y + INN.depth, INN.width, 1],
  // The truck that never got out of town, across all of the highway
  ["trailer", 5, HIGHWAY.y, 2.8, 5.4, "e"],
  ["truckCab", 5.4, HIGHWAY.y + 5.4, 4.6, 2.6],
  // And at the other end those who let nobody in
  ["barrier", 58, HIGHWAY.y, 0.8, 2.6, "e"],
  ["barrier", 58, HIGHWAY.y + 2.7, 0.8, 2.6, "e"],
  ["barrier", 58, HIGHWAY.y + 5.4, 0.8, 2.6, "e"],
  ["patrolCar", 54.4, HIGHWAY.y + 1, 1.9, 3.9, "e"],
  // Cover on the way over
  ["car", 21.4, HIGHWAY.y + 1.2, 3.8, 1.8],
  ["van", 33, HIGHWAY.y + 4.4, 4.4, 2],
  ["car", 45, HIGHWAY.y + 1.6, 3.8, 1.8],
  ["car", 17.6, LOT.y + 3, 1.9, 3.9, "n"],
  ["car", 25.4, LOT.y + 2.6, 1.9, 3.9, "n"],
  ["car", 40.6, LOT.y + 3, 1.9, 3.9, "s"],
  ["streetlight", 21.6, LOT.y + 0.4, 0.4, 0.4],
  ["streetlight", 38, LOT.y + 0.4, 0.4, 0.4],
])

const ground: readonly Ground[] = [
  { ...HIGHWAY, is: "asphalt" },
  { ...LOT, is: "gravel" },
  { x: LOT.x, y: LOT.y + LOT.depth, width: LOT.width, depth: 1, is: "slabs" },
]

const places: readonly Place[] = [
  {
    ...{ id: "innLot", danger: 0, at: { x: 32, y: LOT.y + 4 } },
    area: { ...LOT, depth: LOT.depth + 1 },
  },
  {
    ...{ id: "highway", danger: 1, area: HIGHWAY },
    at: { x: 30, y: HIGHWAY.y + 2.5 },
  },
]

export const SOUTH_OF_TOWN = {
  /** How deep all of it is, from the highway on. */
  depth: HIGHWAY.depth + DEEP,
  ...{ houses, things, ground, places },
  /** Whoever is in here is through the inn's door, */
  door: { x: DOOR, y: INN.y - 0.8, width: 2, depth: 0.8 },
  /** and here they begin. */
  starts: [
    { x: DOOR + 0.5, y: INN.y - 2.2 },
    { x: DOOR + 1.5, y: INN.y - 2.2 },
  ],
} as const
