import type { Ground } from "./ground"
import type { House } from "./kinds"
import { door, windows, type Part } from "./part"
import type { Post } from "./posts"
import { standing, type Row } from "./things"

/*
 * The gas station by itself in its clearing, from a corner of its own on: the pumps under their
 * canopy to the south, at the highway, a shop and a garage, and behind them what nobody came
 * back for. One gets in through the shop, the bay and the back door of the garage.
 */

const STATION = { x: 39, y: 13, width: 18, depth: 8 }
const CANOPY = { x: 40, y: 24.6, width: 15, depth: 7 }

const houses: readonly House[] = [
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

const INSIDE: readonly Row[] = [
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

const OUTSIDE: readonly Row[] = [
  ["fuelPump", 44, 26, 0.9, 0.9, "e"],
  ["fuelPump", 44, 29, 0.9, 0.9, "e"],
  ["fuelPump", 50.4, 26, 0.9, 0.9, "e"],
  ["fuelPump", 50.4, 29, 0.9, 0.9, "e"],
  ["canopyPost", 44.2, 27.7, 0.5, 0.5],
  ["canopyPost", 50.6, 27.7, 0.5, 0.5],
  ["car", 46.7, 26.4, 1.9, 3.9, "n"],
  ["iceBox", 45.4, 21.05, 1.8, 0.8],
  ["bin", 42.2, 21.1, 0.6, 0.6],
  ["postbox", 39.6, 21.2, 0.7, 0.7],
  ["priceSign", 38, 34, 1.8, 0.6],
  ["car", 54, 33, 3.8, 1.8],
  ["logPile", 37.2, 15, 1.2, 3.4, "e"],
  // Behind it, what nobody came back for
  ["car", 39.4, 9, 3.8, 1.8],
  ["tyres", 44.6, 9, 1.3, 1.3],
  ["billboard", 47, 8.4, 6, 0.4],
  ["van", 48.6, 9.6, 4.4, 2],
  ["crates", 58.2, 10, 1.3, 1.3],
  ["car", 58, 23, 1.9, 3.9, "s"],
]

const ground: readonly Ground[] = [
  { is: "earth", x: 36.4, y: 8, width: 24, depth: 14 },
  { is: "gravel", x: 36.4, y: 20.6, width: 24, depth: 5 },
  { is: "asphalt", x: 37, y: 23.6, width: 23, depth: 14.4 },
  { is: "slabs", x: 41.4, y: 21, width: 3.4, depth: 1.4 },
  { is: "slabs", x: 43.6, y: 25.4, width: 1.7, depth: 5.2 },
  { is: "slabs", x: 50, y: 25.4, width: 1.7, depth: 5.2 },
]

const EAST = 0
const posts: readonly Post[] = [
  { id: "pumps", kind: "runner", x: 57, y: 29.5 },
  { id: "shop", kind: "runner", x: 45.5, y: 17.5 },
  {
    ...{ id: "garage", kind: "runner", x: 55.3, y: 16.2 },
    sits: { way: EAST, share: 100, does: "busy" },
  },
  { id: "scrapyard", kind: "spitter", x: 46.5, y: 11.6 },
]

export const STATION_PART: Part = {
  ...{ houses, ground, posts },
  things: standing([...INSIDE, ...OUTSIDE]),
  places: [
    { id: "gasStation", danger: 2, at: { x: 44.5, y: 18.5 }, area: STATION },
    {
      ...{ id: "scrapyard", danger: 2, at: { x: 46.5, y: 12.5 } },
      area: { x: 36, y: 7, width: 25.5, depth: 6 },
    },
    {
      ...{ id: "pumps", danger: 2, at: { x: 48.5, y: 24 } },
      area: { x: 36, y: 13, width: 25.5, depth: 25 },
    },
  ],
  always: [
    { of: { kind: "fridge", x: 40.4, y: 13.2 }, what: "water" },
    { of: { kind: "fridge", x: 43, y: 13.2 }, what: "water" },
    // In the shop, and in the mechanic's locker
    { of: { kind: "cupboard", x: 46.2, y: 13.2 }, what: "medicine" },
    { of: { kind: "wardrobe", x: 56, y: 19.2 }, what: "painting" },
    // On its way to somebody, in the van behind it
    { of: { kind: "van", x: 48.6, y: 9.6 }, what: "burner" },
  ],
}
