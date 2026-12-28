import type { Ground } from "./ground"
import type { House } from "./kinds"
import { door, windows, type Part } from "./part"
import { standing, type Row } from "./things"

/*
 * Where pans were mended: a small workshop by itself among the firs, just off the highway, from a
 * corner of its own on. It is the first place that one comes to from the inn.
 */

export const WORKSHOP = { x: 1, y: 2, width: 7, depth: 5 }

const houses: readonly House[] = [
  {
    ...{ ...WORKSHOP, id: "workshop", floor: "boards" },
    openings: [
      door("south", 2.5),
      ...windows("south", 1.4, 0.7, 5),
      ...windows("east", 1.4, 1.8),
    ],
  },
]

const ROWS: readonly Row[] = [
  ["shelf", 1.3, 2.3, 1.8, 0.7],
  ["workbench", 3.4, 2.3, 2.8, 0.8],
  ["barrels", 6.6, 2.4, 1.1, 1.1],
  ["shelf", 1.3, 4, 0.7, 2.2, "e"],
  // Before it, what was brought to be mended
  ["crates", 1.3, 7.3, 1.3, 1.3],
  ["barrow", 6.4, 7.4, 1.5, 0.9],
]

const ground: readonly Ground[] = [
  { is: "earth", x: 0.2, y: 1.4, width: 8.8, depth: 8 },
  { is: "gravel", x: 3.2, y: 7, width: 2.6, depth: 4.2 },
]

export const WORKSHOP_PART: Part = {
  ...{ houses, ground },
  things: standing(ROWS),
  places: [
    {
      ...{ id: "workshop", danger: 1, at: { x: 4.5, y: 8 } },
      area: { x: 0, y: 1, width: 9.2, depth: 8.4 },
    },
  ],
  people: { armorer: { x: 6, y: 5 } },
  posts: [{ id: "workshop", kind: "runner", x: 2.4, y: 9.4 }],
}
