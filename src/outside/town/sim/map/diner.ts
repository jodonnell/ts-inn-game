import type { Ground } from "./ground"
import type { House } from "./kinds"
import { door, windows, type Part } from "./part"
import type { Post } from "./posts"
import { standing, type Row } from "./things"

/*
 * The diner by itself in its clearing, from a corner of its own on: its lot before it, to the
 * south, and what nobody is to see behind it. One gets in by the front door and by the kitchen.
 */

const DINER = { x: 7, y: 14, width: 18, depth: 13 }

/** Where each booth begins: a seat, a table and another seat, with a high back at both ends. */
const BOOTHS = [8, 11, 18, 21]
const BACKS = [8, 11, 14, 18, 21, 24]

const houses: readonly House[] = [
  {
    ...{ ...DINER, id: "diner", floor: "tiles" },
    openings: [
      door("south", 8),
      door("north", 13),
      ...windows("south", 2.4, ...BOOTHS.map((x) => x - DINER.x + 0.3)),
      ...windows("east", 2.4, 6, 9),
    ],
    walls: [
      // Between the kitchen and the counter: a hatch for plates, and a swing door
      {
        ...{ runs: "east", x: DINER.x, y: 19, long: DINER.width },
        gaps: [
          [4, 4],
          [14, 2],
        ],
      },
      // Where it is cold
      { runs: "south", x: 11, y: DINER.y, long: 5, gaps: [[2, 2]] },
    ],
  },
]

const INSIDE: readonly Row[] = [
  // The cold room, with the best of it
  ["shelf", 7.4, 14.2, 2.6, 0.7],
  ["sack", 7.2, 18, 1.1, 0.85],
  ["cupboard", 9.2, 18.1, 1.5, 0.75],
  ["grill", 14.7, 14.2, 3, 0.9],
  ["oven", 12.8, 14.2, 1.7, 0.9],
  ["fridge", 23, 14.2, 1.6, 0.9],
  ["prep", 14.8, 16.15, 4, 0.85],
  ["crates", 23.6, 17.7, 1.1, 1.1],
  ["hatch", 11.12, 18.75, 3.86, 0.5],
  ["till", 9, 21, 1, 1.1],
  ["lunchCounter", 10, 21, 10, 1.1],
  ["pies", 20, 21, 1.4, 1.1],
  ["jukebox", 7.2, 23.2, 0.8, 1.2, "e"],
  ...BACKS.map((x): Row => ["boothBack", x - 0.12, 25, 0.24, 1.8]),
  ...BOOTHS.map((x): Row => ["boothTable", x + 0.95, 25.1, 1.1, 1.7]),
]

const OUTSIDE: readonly Row[] = [
  ["dumpster", 8.4, 9.8, 2.4, 1.3],
  ["dumpster", 17, 9.8, 2.4, 1.3],
  ["crates", 12.4, 12.8, 1.1, 1.1],
  ["barrels", 23.4, 12.8, 1.1, 1.1],
  ["billboard", 5.2, 28.6, 0.5, 6, "e"],
  ["car", 9, 30, 1.9, 3.9, "n"],
  ["car", 12.4, 30.3, 1.9, 3.9, "s"],
  ["van", 21, 30, 2.2, 4.4, "n"],
  ["booth", 27, 28.4, 1.1, 1.1],
  ["dinerSign", 16.6, 35.6, 1, 1],
  ["streetlight", 27.4, 34.4, 0.4, 0.4],
  // Firewood, for whoever still lights a fire
  ["logPile", 26.6, 15.4, 1.2, 3.4, "e"],
  ["stump", 27.6, 20.4, 0.9, 0.9],
]

const ground: readonly Ground[] = [
  { is: "gravel", x: 5, y: 26.6, width: 24, depth: 10 },
  { is: "earth", x: 5, y: 9, width: 24, depth: 5.2 },
  { is: "earth", x: 25, y: 13, width: 4, depth: 14 },
  // Only right before the doors
  { is: "boards", x: 14.6, y: 27, width: 2.8, depth: 1.5 },
  { is: "slabs", x: 19.4, y: 12.8, width: 3.2, depth: 1.2 },
]

const [EAST, WEST, NORTH] = [0, 2048, 3072]
const sitting = (
  what: "booth" | "stool",
  all: readonly (readonly [x: number, y: number, way: number])[],
  share: number,
  awake: readonly number[],
): readonly Post[] =>
  all.map(([x, y, way], i) => ({
    ...{ id: `${what}-${i}`, kind: i % 3 === 2 ? "spitter" : "runner", x, y },
    sits: { way, share, does: awake.includes(i) ? "awake" : "asleep" },
  }))

/** Where stools stand before the counter, and some sit on them. */
export const STOOLS = [11.5, 13.5, 15.5, 17.5, 19.5].map((x) => ({
  ...{ x, y: 22.5 },
}))

const posts: readonly Post[] = [
  ...sitting(
    "booth",
    BOOTHS.flatMap((x) => [
      [x + 0.52, 25.6, EAST] as const,
      [x + 2.48, 25.6, WEST] as const,
    ]),
    75,
    // One of them still watches the west end of the counter
    [3],
  ),
  ...sitting(
    "stool",
    STOOLS.filter((_, i) => i % 2 === 1).map(
      ({ x, y }) => [x, y, NORTH] as const,
    ),
    60,
    [0],
  ),
  // At the grill, and at the workbench of the garage, with their backs to who comes
  {
    ...{ id: "cook", kind: "runner", x: 16.6, y: 15.6 },
    sits: { way: NORTH, share: 100, does: "busy" },
  },
  { id: "dinerLot", kind: "runner", x: 7.4, y: 34.4 },
  { id: "alley", kind: "runner", x: 8.6, y: 12.2 },
]

export const DINER_PART: Part = {
  ...{ houses, ground, posts },
  things: standing([...INSIDE, ...OUTSIDE]),
  places: [
    {
      ...{ id: "dinerKitchen", danger: 3, at: { x: 16.5, y: 17.6 } },
      area: { ...DINER, depth: 5 },
    },
    { id: "diner", danger: 3, at: { x: 12.5, y: 19.7 }, area: DINER },
    {
      ...{ id: "dinerAlley", danger: 2, at: { x: 14.5, y: 11.5 } },
      area: { x: 3, y: 8, width: 27, depth: 6 },
    },
    {
      ...{ id: "dinerLot", danger: 1, at: { x: 16, y: 29 } },
      area: { x: 3, y: 14, width: 27, depth: 24 },
    },
  ],
  always: [
    // The cold room, the kitchen, and what is on show on the counter
    { of: { kind: "shelf", x: 7.4, y: 14.2 }, what: "food" },
    { of: { kind: "fridge", x: 23, y: 14.2 }, what: "food" },
    { of: { kind: "pies", x: 20, y: 21 }, what: "food" },
    { of: { kind: "sack", x: 7.2, y: 18 }, what: "flour" },
    { of: { kind: "cupboard", x: 9.2, y: 18.1 }, what: "trophy" },
  ],
  /** The cold room has one way in only. */
  vaults: [
    {
      room: { x: 7, y: 14, width: 4, depth: 5 },
      door: { x: 10.9, y: 16, width: 0.2, depth: 2 },
    },
  ],
  people: { baker: { x: 8.5, y: 16.5 } },
}
