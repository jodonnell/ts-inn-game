import type { Point, Rect } from "@/src/shared/sim/places"
import {
  TILE,
  type Building,
  type Danger,
  type Den,
  type LootId,
  type Spot,
  type TownMap,
  type TownThing,
} from "./place"

/*
 * One street and a small square, with the inn at the west end: the chemist, the bakery, a
 * house, and a villa further on. It is as simple as can be, to play the loop in. See
 * docs/town-plan.md for what a map is.
 */

const at = (x: number, y: number): Point => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
})
const area = (x: number, y: number, width: number, height: number): Rect => ({
  ...at(x, y),
  width: Math.round(width * TILE),
  height: Math.round(height * TILE),
})

/** How thick walls are, in tiles. */
const THICK = 0.5

/** A house with doorways in its south side, each from there on and so wide, in tiles. */
const house = (
  id: string,
  [x, y, width, height]: readonly [number, number, number, number],
  doors: readonly (readonly [number, number])[],
): Readonly<{ building: Building; walls: readonly TownThing[] }> => {
  const south = y + height - THICK
  const wall = (...of: Parameters<typeof area>): TownThing => ({
    ...area(...of),
    kind: "wall",
  })
  let from = x
  const front: TownThing[] = []
  for (const [door, wide] of doors) {
    front.push(wall(from, south, door - from, THICK))
    from = door + wide
  }
  return {
    building: {
      id,
      area: area(x, y, width, height),
      doorways: doors.map(([door, wide]) => area(door, south, wide, THICK)),
    },
    walls: [
      wall(x, y, width, THICK),
      wall(x, y + THICK, THICK, height - 2 * THICK),
      wall(x + width - THICK, y + THICK, THICK, height - 2 * THICK),
      ...front,
      wall(from, south, x + width - from, THICK),
    ],
  }
}

const CHEMIST = house("chemist", [17, 3, 9, 8], [[21, 1]])
const BAKERY = house("bakery", [34, 2, 10, 8], [[38, 2]])
const HOUSE = house("house", [54, 3, 8, 8], [[57, 1]])
const VILLA = house("villa", [68, 2, 11, 9], [[73, 1]])
const HOUSES = [CHEMIST, BAKERY, HOUSE, VILLA]

const thing = (
  kind: string,
  where: Parameters<typeof area>,
  low?: true,
): TownThing => ({ ...area(...where), kind, ...(low && { low }) })

const spot = (
  id: string,
  kind: string,
  worth: Danger,
  where: Parameters<typeof area>,
  always?: LootId,
): Spot => ({ ...area(...where), id, kind, worth, ...(always && { always }) })

const SPOTS: readonly Spot[] = [
  spot("chemist-shelf", "shelf", 1, [18.5, 3.5, 2.5, 0.6]),
  spot("chemist-cabinet", "cupboard", 1, [22, 3.5, 2, 0.6], "medicine"),
  spot("chemist-drawers", "cupboard", 1, [17.5, 7.5, 0.6, 1.5]),
  spot("alley-crate", "crate", 1, [27, 5, 1, 1]),
  spot("alley-boxes", "crate", 2, [31.5, 4, 1.5, 1]),
  spot("bakery-shelf", "shelf", 2, [43, 7, 0.5, 2]),
  spot("bakery-sacks", "sacks", 2, [39, 2.5, 2, 0.8], "flour"),
  spot("square-crate", "crate", 2, [46, 9, 1, 1]),
  spot("street-crate", "crate", 2, [51, 21, 1, 1]),
  spot("house-dresser", "cupboard", 3, [54.5, 5, 0.6, 2], "trophy"),
  spot("house-kitchen", "shelf", 3, [57, 3.5, 2.5, 0.6]),
  spot("house-wardrobe", "cupboard", 3, [60.9, 5, 0.6, 1.8]),
  spot("villa-safe", "cupboard", 4, [69, 2.5, 1.5, 0.6]),
  spot("villa-shelf", "shelf", 4, [72, 2.5, 2.5, 0.6]),
  spot("villa-chest", "crate", 4, [77, 4, 1, 1]),
]

const THINGS: readonly TownThing[] = [
  ...HOUSES.flatMap(({ walls }) => walls),
  // The wall between the shop and the bakehouse
  thing("wall", [34.5, 6, 7.5, THICK]),
  thing("wall", [43, 6, 0.5, THICK]),
  ...SPOTS.map(({ id: _, worth: __, always: ___, ...each }): TownThing => {
    void [_, __, ___]
    return each
  }),
  thing("inn", [0, 0, 14, 11]),
  // Behind the houses, and along the south side
  ...(
    [
      [14, 0, 3, 5],
      [17, 0, 17, 3],
      [34, 0, 10, 2],
      [44, 0, 10, 4],
      [54, 0, 8, 3],
      [62, 0, 6, 5],
      [68, 0, 12, 2],
      [0, 24, 80, 2],
    ] as const
  ).map((where) => thing("hedge", [...where])),
  thing("counter", [20, 7, 4, 0.7], true),
  thing("counter", [35, 7.6, 2.5, 0.7], true),
  thing("oven", [36.5, 2.5, 1.8, 1]),
  thing("table", [57, 6.5, 2, 1], true),
  thing("table", [71, 6, 3, 1.2], true),
  thing("car", [22, 17, 3.5, 1.7]),
  thing("crates", [30, 13, 2, 1]),
  thing("fountain", [39, 15, 3, 3], true),
  thing("bench", [35, 21, 2, 0.7], true),
  thing("bench", [44, 21, 2, 0.7], true),
  thing("tree", [33, 18, 1, 1]),
  thing("tree", [47, 14, 1, 1]),
  thing("cart", [49, 17, 3, 1.5]),
  thing("crates", [57, 16, 2, 1]),
  thing("car", [61, 21, 3.5, 1.7]),
  thing("crates", [65, 12, 1, 2]),
]

const den = (x: number, y: number, danger: Danger, wanders = 2.5): Den => ({
  ...{ ...at(x, y), danger, wanders: Math.round(wanders * TILE) },
})

export const STREET: TownMap = {
  size: { width: 80 * TILE, height: 26 * TILE },
  grounds: [
    { kind: "road", area: area(0, 14, 80, 8) },
    { kind: "square", area: area(30, 10, 20, 14) },
    ...HOUSES.map(({ building }) => ({ kind: "floor", area: building.area })),
  ],
  things: THINGS,
  buildings: HOUSES.map(({ building }) => building),
  spots: SPOTS,
  dens: [
    ...[den(23.5, 9, 1, 1), den(27.5, 14.5, 1), den(19.5, 21, 1)],
    den(29, 8, 1),
    ...[den(34, 13.5, 2), den(37.5, 19.5, 2), den(45, 18.5, 2)],
    ...[den(41.5, 8.5, 2, 1), den(42.5, 13, 2)],
    ...[den(53.5, 14.5, 3), den(56, 20, 3), den(60, 14, 3)],
    ...[den(59.5, 8.5, 3, 1), den(50.5, 12.5, 3)],
    ...[den(73.5, 16.5, 4), den(69.5, 19.5, 4), den(76, 13.5, 4)],
    den(75.5, 8.5, 3, 1),
  ],
  parts: [
    { id: "street", area: area(0, 11, 30, 13), danger: 1 },
    { id: "square", area: area(30, 10, 20, 14), danger: 2 },
    { id: "end", area: area(50, 11, 15, 13), danger: 3 },
    { id: "villa", area: area(65, 2, 15, 22), danger: 4 },
  ],
  people: { baker: at(35.5, 4.5) },
  home: {
    door: area(5.7, 11, 2.6, 1.5),
    starts: [at(6.2, 14.5), at(7.8, 14.5)],
  },
  lamps: [
    ...[at(5.6, 11.4), at(8.4, 11.4)].map((each) => ({ ...each, up: 2.2 })),
    ...[at(16, 13), at(30, 22.5), at(45, 11.5), at(53, 22.5)].map((each) => ({
      ...each,
      up: 2.6,
    })),
    { ...at(70, 13), up: 2.6 },
  ],
}
