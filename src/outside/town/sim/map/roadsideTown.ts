import type { Ground } from "./ground"
import type { House, HouseId, Opening, Place, PlaceId, Side } from "./kinds"
import type { Post } from "./posts"
import { standing, type Row } from "./things"

/*
 * The town along the highway, north of it: Main Street, with the diner on its west side and
 * the gas station on its east side. Their fronts look south, where the inn and the camera are,
 * and each can be got into from behind too. What is beyond them is still shut.
 */

/** From west to east, right along the south of the town. */
export const HIGHWAY = { x: 0, y: 38, width: 64, depth: 8 }

const DINER = { x: 7, y: 14, width: 18, depth: 13 }
const STATION = { x: 39, y: 13, width: 18, depth: 8 }
const CANOPY = { x: 40, y: 24.6, width: 15, depth: 7 }

const door = (side: Side, at: number, wide = 2): Opening => ({
  ...{ side, at, wide, is: "door" },
})
const windows = (
  side: Side,
  wide: number,
  ...all: readonly number[]
): readonly Opening[] => all.map((at) => ({ side, at, wide, is: "window" }))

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
  {
    ...{ ...STATION, id: "gasStation", floor: "tiles" },
    openings: [
      door("south", 4),
      door("south", 11, 4),
      door("north", 15),
      ...windows("south", 2.4, 0.6, 6.4),
      ...windows("east", 1.6, 3),
    ],
    walls: [{ runs: "south", x: 48, y: STATION.y, long: 8, gaps: [[2, 2]] }],
  },
  { ...CANOPY, id: "canopy", isRoof: true, openings: [] },
]

const EDGES: readonly Row[] = [
  ["woods", 0, 0, 5, 38],
  ["woods", 5, 0, 21, 9.2],
  ["woods", 37, 0, 27, 8],
  ["woods", 61, 8, 3, 30],
  ["chainFence", 5, 9.3, 21, 0.3],
  ["chainFence", 37, 8.2, 23.4, 0.3],
  ["chainFence", 60.4, 8.5, 0.3, 29.5, "e"],
  // Main Street, from where nobody was let in any more
  ...[26, 28.2, 30.4, 32.6, 34.8].map((x): Row => [
    "barrier",
    x,
    5.4,
    2.2,
    0.8,
  ]),
  ["patrolCar", 28.8, 2.2, 3.9, 1.9],
]

const DINER_INSIDE: readonly Row[] = [
  // The cold room, with the best of it
  ["shelf", 7.4, 14.2, 2.6, 0.7],
  ["sack", 7.2, 18, 1.1, 0.85],
  ["cupboard", 9.2, 18.1, 1.5, 0.75],
  ["grill", 13, 14.2, 3, 0.9],
  ["oven", 16.4, 14.2, 1.7, 0.9],
  ["fridge", 23, 14.2, 1.6, 0.9],
  ["prep", 14.8, 15.9, 4, 1.1],
  ["crates", 23.6, 17.7, 1.1, 1.1],
  ["hatch", 11.12, 18.75, 3.86, 0.5],
  ["till", 9, 21, 1, 1.1],
  ["lunchCounter", 10, 21, 10, 1.1],
  ["pies", 20, 21, 1.4, 1.1],
  ["jukebox", 7.2, 23.2, 0.8, 1.2, "e"],
  ...BACKS.map((x): Row => ["boothBack", x - 0.12, 25, 0.24, 1.8]),
  ...BOOTHS.map((x): Row => ["boothTable", x + 0.95, 25.1, 1.1, 1.7]),
]

const DINER_OUTSIDE: readonly Row[] = [
  ["dumpster", 8.4, 9.8, 2.4, 1.3],
  ["dumpster", 17, 9.8, 2.4, 1.3],
  ["crates", 12.4, 12.8, 1.1, 1.1],
  ["barrels", 23.4, 12.8, 1.1, 1.1],
  ["billboard", 5.2, 28.6, 0.5, 6, "e"],
  ["car", 9, 30, 1.9, 3.9, "n"],
  ["car", 12.4, 30.3, 1.9, 3.9, "s"],
  ["van", 19.4, 30, 2.2, 4.4, "n"],
  ["dinerSign", 23.4, 34.2, 1, 1],
]

const STREET: readonly Row[] = [
  // A bus that nobody got on again, in the middle of it
  ["bus", 30.2, 15.4, 2.4, 8, "e"],
  ["car", 32.6, 29, 1.9, 3.9, "s"],
  ["car", 28.4, 9.4, 3.8, 1.8],
  ["booth", 26.4, 30, 1.1, 1.1],
  ["postbox", 35.8, 25, 0.7, 0.7],
  ["bin", 26.4, 24, 0.6, 0.6],
  ["streetlight", 27.4, 35.4, 0.4, 0.4],
  ["streetlight", 35.2, 20, 0.4, 0.4],
  ["streetlight", 27.4, 11.4, 0.4, 0.4],
  // Along the highway
  ...[6.4, 16.6, 26.6, 37.2, 48, 59].map((x): Row => [
    "telephonePole",
    x,
    37.2,
    0.4,
    0.4,
  ]),
  ["pine", 5.6, 24.4, 0.8, 0.8],
  ["pine", 35.8, 12.2, 0.8, 0.8],
  ["pine", 59, 33.6, 0.8, 0.8],
  ["pine", 5.5, 12, 0.8, 0.8],
]

const STATION_INSIDE: readonly Row[] = [
  ["fridge", 40.4, 13.2, 2.4, 0.8],
  ["fridge", 43, 13.2, 2.4, 0.8],
  ["cupboard", 46.2, 13.2, 1.5, 0.7],
  ["shelf", 41.6, 15.2, 4, 0.8],
  ["shopCounter", 41, 17.2, 0.9, 2.6, "w"],
  ["till", 41, 19.8, 0.9, 0.9, "w"],
  ["shelf", 46.8, 18.4, 1, 2, "w"],
  // The garage
  ["lift", 50.9, 14, 2.2, 4.4],
  ["workbench", 56, 14.6, 0.8, 3.4, "w"],
  ["wardrobe", 56, 19.2, 0.8, 1.4, "w"],
  ["tyres", 48.2, 18.9, 1.2, 1.2],
  ["barrels", 48.3, 13.2, 1.1, 1.1],
]

const STATION_OUTSIDE: readonly Row[] = [
  ["fuelPump", 44, 26, 0.9, 0.9, "e"],
  ["fuelPump", 44, 29, 0.9, 0.9, "e"],
  ["fuelPump", 50.4, 26, 0.9, 0.9, "e"],
  ["fuelPump", 50.4, 29, 0.9, 0.9, "e"],
  ["canopyPost", 44.2, 27.7, 0.5, 0.5],
  ["canopyPost", 50.6, 27.7, 0.5, 0.5],
  ["car", 46.7, 26.4, 1.9, 3.9, "n"],
  ["iceBox", 45.4, 21.05, 1.8, 0.8],
  ["bin", 42.2, 21.1, 0.6, 0.6],
  ["priceSign", 38, 34.6, 1.8, 0.6],
  ["car", 54, 33, 3.8, 1.8],
  // Behind it, what nobody came back for
  ["car", 39.4, 9, 3.8, 1.8],
  ["tyres", 44.6, 9, 1.3, 1.3],
  ["billboard", 47, 8.6, 6, 0.4],
  ["van", 48.6, 9.6, 4.4, 2],
  ["crates", 58.6, 10, 1.3, 1.3],
  ["car", 58.2, 23, 1.9, 3.9, "s"],
]

const ground: readonly Ground[] = [
  { is: "earth", x: 37, y: 8, width: 24, depth: 5 },
  { is: "asphalt", x: 5, y: 9, width: 21, depth: 29 },
  { is: "asphalt", x: 37, y: 13, width: 23.4, depth: 25 },
  { is: "slabs", x: 26, y: 0, width: 11, depth: 38 },
  { is: "asphalt", x: 28, y: 0, width: 7, depth: 38 },
  // Before the diner and the shop, and round the pumps
  { is: "slabs", x: 7, y: 27, width: 18, depth: 1.6 },
  { is: "slabs", x: 39, y: 21, width: 10, depth: 1.4 },
  { is: "slabs", x: 43.6, y: 25.4, width: 1.7, depth: 5.2 },
  { is: "slabs", x: 50, y: 25.4, width: 1.7, depth: 5.2 },
  // Grass along the highway, but where one drives in
  { is: "grass", x: 5, y: 36.8, width: 6, depth: 1.2 },
  { is: "grass", x: 17, y: 36.8, width: 9, depth: 1.2 },
  { is: "grass", x: 37, y: 36.8, width: 5, depth: 1.2 },
  { is: "grass", x: 52, y: 36.8, width: 9, depth: 1.2 },
]

const place = (
  id: PlaceId,
  danger: Place["danger"],
  [x, y, width, depth]: readonly [number, number, number, number],
  [atX, atY]: readonly [number, number],
): Place => ({
  ...{ id, danger, area: { x, y, width, depth }, at: { x: atX, y: atY } },
})
const inHouse = (id: HouseId & PlaceId, danger: Place["danger"]) =>
  houses
    .filter((house) => house.id === id)
    .map(({ x, y, width, depth }) =>
      place(id, danger, [x, y, width, depth], [x + 5.5, y + 5.5]),
    )

/** The first that fits counts. */
const places: readonly Place[] = [
  place("dinerKitchen", 3, [7, 14, 18, 5], [19.5, 15.5]),
  ...inHouse("diner", 3),
  ...inHouse("gasStation", 2),
  place("dinerAlley", 2, [5, 9, 21, 5], [14.5, 11.5]),
  place("dinerLot", 1, [5, 14, 21, 24], [16, 29]),
  place("scrapyard", 2, [37, 8, 24, 5], [46.5, 12.5]),
  place("pumps", 2, [37, 13, 24, 25], [48.5, 24]),
  place("mainStreet", 2, [26, 0, 11, 38], [29, 26.5]),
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
    // One watches the west end of the counter, and one the wall
    [3, 6],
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
    ...{ id: "cook", kind: "runner", x: 13.5, y: 15.6 },
    sits: { way: NORTH, share: 100, does: "busy" },
  },
  { id: "dinerLot", kind: "runner", x: 7.4, y: 34.4 },
  { id: "alley", kind: "runner", x: 8.6, y: 12.2 },
  { id: "street", kind: "spitter", x: 35.6, y: 17 },
  { id: "roadblock", kind: "runner", x: 33.5, y: 8.5 },
  { id: "pumps", kind: "runner", x: 57, y: 29.5 },
  { id: "shop", kind: "runner", x: 45.5, y: 17.5 },
  {
    ...{ id: "garage", kind: "runner", x: 55.3, y: 16.2 },
    sits: { way: EAST, share: 100, does: "busy" },
  },
  { id: "scrapyard", kind: "spitter", x: 46.5, y: 11.6 },
]

export const NORTH_OF_HIGHWAY = {
  ...{ houses, ground, places, posts },
  things: standing([
    ...[...EDGES, ...DINER_INSIDE, ...DINER_OUTSIDE, ...STREET],
    ...[...STATION_INSIDE, ...STATION_OUTSIDE],
  ]),
  /** The cold room of the diner has one way in only. */
  vaults: [
    {
      room: { x: 7, y: 14, width: 4, depth: 5 },
      door: { x: 10.9, y: 16, width: 0.2, depth: 2 },
    },
  ],
  baker: { x: 8.5, y: 16.5 },
} as const
