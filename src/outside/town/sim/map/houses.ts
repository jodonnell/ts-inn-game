import type { House, InnerWall, Opening, Side } from "./kinds"

/*
 * The houses. Fronts look south or east, where the camera is. In most one can go through:
 * a back door makes a way round of it, though not every night: see bars.ts.
 */

const door = (side: Side, at: number, wide = 2): Opening => ({
  ...{ side, at, wide, is: "door" },
})
const windows = (
  side: Side,
  wide: number,
  ...all: readonly number[]
): readonly Opening[] => all.map((at) => ({ side, at, wide, is: "window" }))
const wall = (
  runs: InnerWall["runs"],
  [x, y, long]: readonly [number, number, number],
  ...gaps: InnerWall["gaps"]
): InnerWall => ({ runs, x, y, long, gaps })

export const HOUSES: readonly House[] = [
  {
    ...{
      id: "boardingHouse",
      x: 84,
      y: 66,
      width: 16,
      depth: 12,
      isShut: true,
    },
    openings: [
      door("south", 7),
      ...windows("south", 1.4, 1, 3.6, 5.2, 10, 11.8, 13.6),
      ...windows("east", 1.4, 2, 5, 8),
    ],
  },
  {
    ...{ id: "bakery", x: 56, y: 53, width: 10, depth: 9, floor: "tiles" },
    openings: [
      door("south", 4),
      door("north", 7),
      ...windows("south", 2.4, 1, 6.8),
    ],
    walls: [
      wall("east", [56, 57, 10], [2, 2]),
      wall("south", [60, 53, 4], [2, 1.7]),
    ],
  },
  {
    ...{ id: "chemist", x: 66, y: 67, width: 12, depth: 11, floor: "tiles" },
    openings: [
      door("south", 5),
      door("east", 1),
      ...windows("south", 2.6, 1.4, 8),
      ...windows("east", 1.6, 5, 8),
    ],
    walls: [wall("east", [66, 71, 12], [2, 2])],
  },
  {
    ...{ id: "wash", x: 72, y: 53, width: 11, depth: 9, floor: "tiles" },
    openings: [
      door("south", 8),
      door("north", 2),
      ...windows("south", 3, 1, 4.5),
    ],
    walls: [wall("east", [72, 56, 11], [7, 2])],
  },
  {
    ...{ id: "hardware", x: 37, y: 50, width: 11, depth: 12, floor: "boards" },
    openings: [
      door("east", 5),
      door("west", 8),
      ...windows("east", 2.6, 1.4, 8.2),
      ...windows("south", 1.6, 2, 7),
    ],
    walls: [wall("south", [41, 50, 12], [2, 2], [8, 2])],
  },
  {
    ...{ id: "church", x: 20, y: 64, width: 18, depth: 13, floor: "slabs" },
    openings: [
      door("east", 6),
      door("south", 1),
      ...windows("south", 1.2, 5, 8, 11, 14),
      ...windows("east", 1, 3, 10),
    ],
    walls: [
      wall("south", [24, 64, 13], [2, 2], [9, 2]),
      wall("east", [33, 68, 5], [1, 2]),
      wall("south", [33, 64, 4]),
    ],
  },
  {
    ...{ id: "school", x: 18, y: 32, width: 22, depth: 11, floor: "boards" },
    openings: [
      door("south", 10),
      door("north", 18),
      ...windows("south", 1.8, 1.5, 4.5, 7.2, 13, 16, 19),
      ...windows("east", 1.8, 2, 7),
    ],
    walls: [
      wall("east", [18, 38, 22], [5, 2], [14, 2]),
      wall("south", [29, 32, 6], [1, 2]),
      wall("south", [35, 32, 6], [3, 2]),
    ],
  },
  {
    ...{ id: "cinema", x: 58, y: 31, width: 20, depth: 14, floor: "carpet" },
    openings: [
      door("south", 7, 3),
      door("south", 11, 3),
      door("west", 3),
      ...windows("south", 1.6, 2, 16),
    ],
    walls: [
      wall("east", [58, 40, 20], [2, 2], [16, 2]),
      wall("south", [73, 40, 5], [2, 2]),
    ],
  },
  {
    ...{ id: "petrol", x: 113, y: 66, width: 11, depth: 10, floor: "tiles" },
    openings: [
      door("south", 4),
      door("west", 2),
      ...windows("south", 2.6, 0.8, 7),
    ],
    walls: [wall("east", [113, 70, 11], [8, 2])],
  },
  {
    ...{ id: "station", x: 48, y: 9, width: 30, depth: 10, floor: "tiles" },
    openings: [
      door("south", 8),
      door("south", 20),
      door("north", 14, 3),
      door("east", 4),
      ...windows("south", 2, 1.4, 4.8, 12, 15.5, 24, 27),
    ],
    walls: [
      wall("south", [55, 9, 10], [4, 2]),
      wall("south", [71, 9, 10], [6, 2]),
    ],
  },
  {
    ...{ id: "hotel", x: 14, y: 5, width: 27, depth: 14, floor: "carpet" },
    openings: [
      door("south", 12, 3),
      door("east", 3),
      ...windows("south", 1.6, 1.2, 4, 7, 17, 20, 23.4),
      ...windows("east", 1.6, 8, 11),
    ],
    walls: [
      wall("south", [22, 5, 14], [9, 2]),
      wall("south", [33, 5, 14], [3, 2], [10, 2]),
      wall("east", [14, 10, 8], [3, 2]),
      wall("east", [33, 10, 8], [5, 2]),
    ],
  },
  {
    ...{ id: "narrowHouse", x: 66, y: 54, width: 6, depth: 8, isShut: true },
    openings: [door("south", 0.8, 1.2), ...windows("south", 1.2, 3.6)],
  },
  {
    ...{ id: "undertaker", x: 83, y: 53, width: 10, depth: 9 },
    floor: "boards",
    openings: [
      door("south", 4),
      door("north", 1),
      ...windows("south", 2, 1, 7),
      ...windows("east", 1.4, 5.4),
    ],
    walls: [wall("east", [83, 57, 10], [2, 2], [7, 2])],
  },
  {
    ...{ id: "schoolHouse", x: 40, y: 32, width: 8, depth: 11, isShut: true },
    openings: [
      door("east", 5, 1.2),
      ...windows("east", 1.4, 1.6, 8),
      ...windows("south", 1.4, 1.4, 5),
    ],
  },
  {
    ...{ id: "greenHouse", x: 91, y: 33, width: 6, depth: 12, isShut: true },
    openings: [door("south", 3.6, 1.2), ...windows("south", 1.4, 1)],
  },
  {
    ...{ id: "pinkHouse", x: 97, y: 33, width: 7, depth: 12, isShut: true },
    openings: [
      door("south", 1, 1.2),
      ...windows("south", 1.4, 3.6),
      ...windows("east", 1.4, 2, 5.2, 8.6),
    ],
  },
  {
    ...{ id: "northVilla", x: 115, y: 34, width: 8, depth: 8, isShut: true },
    openings: [
      door("south", 3.4, 1.2),
      ...windows("south", 1.4, 1, 5.6),
      ...windows("east", 1.4, 3),
    ],
  },
  {
    ...{ id: "southVilla", x: 115, y: 50, width: 8, depth: 7, isShut: true },
    openings: [
      door("south", 1.4, 1.2),
      ...windows("south", 1.4, 3.6, 5.8),
      ...windows("east", 1.4, 2.6),
    ],
  },
]

export const houseOf = (id: House["id"]) =>
  HOUSES.find((house) => house.id === id)!
