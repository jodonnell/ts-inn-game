import type { Ground } from "./ground"
import type { House } from "./kinds"
import { door, windows, type Part } from "./part"
import type { Post } from "./posts"
import { standing, type Row } from "./things"

/*
 * Where loggers lived, in the woods beyond the ambulance, from a corner of its own clearing on: one
 * long house, with a kitchen to cook for all of them and their bunks behind it, and their yard
 * before it. One gets there by a single path, past the ambulance, and it is the furthest that one can
 * go. So one needs a filter to get there and back.
 */

export const BUNKHOUSE = { x: 8.6, y: 1.4, width: 11, depth: 6.4 }

const houses: readonly House[] = [
  {
    ...{ ...BUNKHOUSE, id: "bunkhouse", floor: "boards" },
    openings: [
      door("south", 2.2),
      ...windows("south", 1.4, 0.5, 4.6, 7.2, 9.1),
      ...windows("east", 1.4, 2.4),
    ],
    walls: [
      // Between the kitchen and the bunks
      { runs: "south", x: 15.2, y: BUNKHOUSE.y, long: 6.4, gaps: [[4, 1.8]] },
    ],
  },
]

const ROWS: readonly Row[] = [
  // The kitchen, for twelve
  ["oven", 8.9, 1.6, 1.7, 0.9],
  ["grill", 10.8, 1.6, 2.4, 0.9],
  ["shelf", 13.4, 1.6, 1.6, 0.7],
  ["sack", 8.9, 3.2, 0.85, 1.1, "e"],
  ["longTable", 10.8, 4, 3, 1],
  // Their bunks
  ["cot", 15.6, 1.8, 1, 2.2, "s"],
  ["cot", 17.1, 1.8, 1, 2.2, "s"],
  ["cot", 18.4, 1.8, 1, 2.2, "s"],
  ["cupboard", 17.6, 6.8, 1.5, 0.75, "n"],
  // The yard
  ["van", 1.2, 6.4, 2.2, 4.4, "n"],
  ["logPile", 0.6, 1.2, 1.2, 3.4, "e"],
  ["logTrailer", 11, 14.6, 6, 2.4],
  ["log", 4.8, 16.4, 4.8, 0.7],
  ["log", 5.4, 18, 4.2, 0.8],
  ["stump", 7, 13.4, 0.9, 0.9],
  ["campfire", 9.6, 11.6, 1.1, 1.1],
  ["barrels", 17.8, 9, 1.1, 1.1],
  ["crates", 18.2, 10.6, 1.1, 1.1],
  ["barrow", 5.4, 11.4, 1.5, 0.9],
]

const ground: readonly Ground[] = [
  { is: "earth", x: 0.4, y: 0.6, width: 19.4, depth: 19 },
  { is: "gravel", x: 0.6, y: 5.8, width: 3.6, depth: 6 },
  { is: "boards", x: 10.4, y: 7.8, width: 2.8, depth: 1.4 },
]

const posts: readonly Post[] = [
  { id: "loggersYard", kind: "runner", x: 13.4, y: 12 },
  { id: "loggersTrailer", kind: "spitter", x: 8.6, y: 15 },
  // At the stove, with their back to who comes
  {
    ...{ id: "loggersCook", kind: "runner", x: 11.8, y: 3.1 },
    sits: { way: 3072, share: 100, does: "busy" },
  },
]

export const LOGGERS_PART: Part = {
  ...{ houses, ground, posts },
  things: standing(ROWS),
  // By his van, at the table, and by the bunks
  people: {
    lyle: { x: 4.6, y: 9 },
    auguste: { x: 12.2, y: 5.8 },
    ramona: { x: 17.6, y: 5 },
  },
  places: [
    {
      ...{ id: "bunkhouse", danger: 3, at: { x: 12, y: 6.4 } },
      area: BUNKHOUSE,
    },
    {
      ...{ id: "loggers", danger: 2, at: { x: 5.6, y: 9 } },
      area: { x: 0, y: 0, width: 20, depth: 20 },
    },
  ],
}
