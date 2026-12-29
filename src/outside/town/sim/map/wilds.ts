import type { Ground } from "./ground"
import type { Piece } from "./kinds"
import { partAt, type Part } from "./part"
import { standing, type Row } from "./things"

/*
 * Places that are only in the town that never stays as it is, see twisted.ts, each from a corner of
 * its own on: a fair that nobody has packed up, a graveyard, a playground, and where the police
 * have shut a road that isn't there any more.
 */

const row = (
  many: number,
  [kind, x, y, width, depth, faces]: Row,
  by: number,
): readonly Row[] =>
  Array.from({ length: many }, (_, i) => [
    ...([kind, x + i * by, y, width, depth, faces] as const),
  ])

const FAIR: Part = {
  ...{ houses: [], posts: [] },
  ground: [
    { is: "earth", x: 0.5, y: 0.5, width: 24, depth: 20 },
    { is: "gravel", x: 9.5, y: 8, width: 5, depth: 12.5 },
  ],
  things: standing([
    ["carousel", 9, 1.6, 6, 6],
    ["swingboat", 16.6, 3.2, 6, 2.2],
    ["tent", 1.6, 2, 5, 4.6],
    ["caravan", 1.6, 9.4, 4.4, 2.2, "s"],
    ["generator", 1.8, 13.4, 1.8, 1.4],
    ["stall", 17.6, 8.6, 3.4, 1.8],
    ["stall", 17.6, 13, 3.4, 1.8],
    ["kiosk", 4.8, 16, 2.6, 2.4],
    ["crates", 21.6, 10.6, 1.8, 1.6],
    ["bench", 16.4, 17.4, 2, 0.7],
    ["suitcases", 9.2, 9.4, 1, 1],
    ["fence", 0.6, 20, 8.4, 0.3],
    ["fence", 15, 20, 9.4, 0.3],
    ["post", 9, 19.8, 0.6, 0.6],
    ["post", 14.4, 19.8, 0.6, 0.6],
    ["lamp", 8.4, 13, 0.4, 0.4],
    ["lamp", 15.4, 11.4, 0.4, 0.4],
  ]),
  places: [
    {
      ...{ id: "fair", danger: 3, at: { x: 12, y: 15 } },
      area: { x: 0, y: 0, width: 25, depth: 21 },
    },
  ],
}

const CEMETERY: Part = {
  ...{ houses: [], posts: [] },
  ground: [
    { is: "grass", x: 0.5, y: 0.5, width: 21, depth: 17 },
    { is: "gravel", x: 9.6, y: 1, width: 2.8, depth: 16.5 },
  ],
  things: standing([
    ["lowWall", 0.6, 0.6, 20.8, 0.5],
    ["lowWall", 0.6, 1.1, 0.5, 15.6],
    ["lowWall", 20.9, 1.1, 0.5, 15.6],
    ["lowWall", 0.6, 16.7, 8.6, 0.5],
    ["lowWall", 12.8, 16.7, 8.6, 0.5],
    ["mausoleum", 15.6, 2.4, 3.4, 3],
    ["tomb", 14, 13.4, 2.4, 1.2],
    // One of them is dug.
    ["hole", 18.2, 10.6, 1.2, 1.9],
    ["statue", 10.5, 3, 1, 1],
    ...row(4, ["gravestone", 2, 3, 0.9, 0.4], 1.9),
    ...row(3, ["gravestone", 2.6, 6.4, 0.9, 0.4], 2.2),
    ...row(4, ["gravestone", 2, 9.8, 0.9, 0.4], 1.9),
    ...row(3, ["gravestone", 2.6, 13.2, 0.9, 0.4], 2.2),
    ...row(3, ["gravestone", 13.6, 8.2, 0.9, 0.4], 2),
    ["barrow", 13.6, 10.8, 1.4, 0.8],
    ["bench", 7.4, 14.8, 2, 0.7],
    ["tree", 8.2, 11.2, 0.9, 0.9],
    ["lamp", 12.8, 6, 0.4, 0.4],
    ["lamp", 9, 15.9, 0.4, 0.4],
  ]),
  places: [
    {
      ...{ id: "cemetery", danger: 3, at: { x: 11, y: 12 } },
      area: { x: 0, y: 0, width: 22, depth: 18 },
    },
  ],
}

const PLAYGROUND: Part = {
  ...{ houses: [], posts: [] },
  ground: [{ is: "grass", x: 0.4, y: 0.4, width: 11.2, depth: 13.2 }],
  things: standing([
    ["fence", 0.5, 0.5, 11, 0.3],
    ["fence", 0.5, 0.8, 0.3, 12.4],
    ["slide", 1.8, 2, 3, 1.4, "e"],
    ["roundabout", 7.4, 1.9, 2, 2],
    ["seesaw", 1.8, 6, 3, 0.6],
    ["sandpit", 6.8, 6, 3.4, 2.8],
    ["pram", 2.4, 9, 1, 0.7],
    ["bench", 1.6, 11.4, 2, 0.7],
    ["bin", 4.6, 11.4, 0.8, 0.8],
    ["suitcases", 9.4, 10.6, 1, 1],
    ["lamp", 5.6, 4.4, 0.4, 0.4],
  ]),
  places: [
    {
      ...{ id: "park", danger: 2, at: { x: 7, y: 11 } },
      area: { x: 0, y: 0, width: 12, depth: 14 },
    },
  ],
}

const ROADBLOCK: Part = {
  ...{ houses: [], posts: [] },
  ground: [
    { is: "asphalt", x: 0.4, y: 3, width: 11.2, depth: 5.6 },
    { is: "gravel", x: 0.4, y: 8.6, width: 11.2, depth: 2.4 },
  ],
  things: standing([
    ["barricade", 1, 1.6, 4, 0.9],
    ["barricade", 6.4, 1.6, 4, 0.9],
    ["patrolCar", 1.4, 3.9, 3.9, 1.9, "e"],
    ["patrolCar", 7.8, 3.6, 1.9, 3.9, "s"],
    ["crates", 1.2, 8.4, 1.8, 1.6],
    ["table", 4.4, 8.6, 1, 1],
    ["barrels", 10, 9, 1.1, 1.1],
    ["lamp", 6.2, 3.2, 0.4, 0.4],
  ]),
  places: [
    {
      ...{ id: "lane", danger: 3, at: { x: 6.4, y: 7 } },
      area: { x: 0, y: 0, width: 12, depth: 12 },
    },
  ],
}

/** On the plan they lie south of all that there is of the town in the woods. */
const SOUTH = 117
const at = (x: number, part: Part): Part => partAt({ x, y: SOUTH }, part)
const areaOf = ({ places: [{ area }] }: Part): Piece => area

const parts = {
  fair: at(4, FAIR),
  cemetery: at(36, CEMETERY),
  playground: at(66, PLAYGROUND),
  roadblock: at(86, ROADBLOCK),
}
export const WILD_AREAS = {
  fair: areaOf(parts.fair),
  cemetery: areaOf(parts.cemetery),
  playground: areaOf(parts.playground),
  roadblock: areaOf(parts.roadblock),
}
const all = Object.values(parts)
export const WILDS = {
  things: all.flatMap(({ things }) => things),
  places: all.flatMap(({ places }) => places),
  ground: all.flatMap(({ ground }): readonly Ground[] => ground),
}
