import type { Den } from "@/src/outside/town/sim/place"
import type { FoeKind } from "@/src/outside/combat/sim/yard/state"
import { LAKESIDE } from "./oldLakeside"

/*
 * Where guests who never checked out stand about, in tiles. There are more the further
 * it is from the inn. Nobody is within sight of its door.
 */

export type Post = Readonly<{
  id: string
  kind: FoeKind
  x: number
  y: number
  /** They sit there and look that way, on so many of a hundred nights, and may be fast asleep. */
  sits?: Den["sits"]
}>

type Spot = readonly [kind: "r" | "s" | "l", x: number, y: number]
const KINDS = { r: "runner", s: "spitter", l: "last" } as const

const SPOTS: Readonly<Record<string, readonly Spot[]>> = {
  // The first that one comes to from the inn, so few
  square: [
    ["r", 58.5, 69.4],
    ["s", 54.5, 64.6],
    ["r", 60.6, 79],
  ],
  innStreet: [
    ["r", 73.5, 81.4],
    ["r", 66.6, 83.4],
  ],
  chemist: [["r", 74.4, 69.6]],
  bakery: [["r", 63.6, 55.4]],
  lane: [
    ["r", 73.5, 64.5],
    ["r", 67.4, 63.8],
    ["s", 97.5, 64.6],
  ],
  park: [["r", 47.5, 93.5]],
  lido: [
    ["r", 81.5, 97.2],
    ["s", 90, 94.6],
  ],
  petrol: [
    ["r", 106.5, 91],
    ["s", 118.6, 88],
  ],
  longStreet: [
    ["r", 51.5, 55],
    ["s", 54, 44.5],
  ],
  row: [
    ["r", 64, 49],
    ["r", 82.6, 49.6],
    ["s", 95.5, 50.4],
  ],
  cemetery: [
    ["r", 24, 92.4],
    ["s", 34, 92.6],
    ["r", 28.5, 97],
  ],
  churchLane: [
    ["r", 15, 50.5],
    ["s", 15, 84],
  ],
  church: [["r", 30.4, 70.6]],
  school: [
    ["r", 24.6, 40.4],
    ["s", 28, 55],
    ["r", 32, 45.6],
  ],
  cinema: [
    ["r", 67.3, 38.4],
    ["s", 70, 32.8],
    ["r", 85.6, 36],
  ],
  fairLane: [
    ["r", 107, 37],
    ["s", 107.6, 60.4],
  ],
  fair: [
    ["r", 92.6, 17.4],
    ["r", 104.4, 9.4],
    ["s", 111.6, 15],
    ["s", 118, 12.6],
  ],
  station: [
    ["r", 61.8, 14.6],
    ["s", 67.4, 7],
    ["r", 75.6, 13.6],
    ["r", 56.6, 22],
  ],
  avenue: [
    ["r", 60, 28],
    ["s", 84.6, 26.4],
    ["r", 31, 26.6],
  ],
  hotel: [
    ["r", 20, 21.6],
    ["r", 35.4, 22],
    ["l", 27.5, 14.6],
    ["s", 36.6, 14.6],
    ["r", 17, 14],
    ["s", 43.4, 16],
  ],
}

export const POSTS: readonly Post[] = [
  ...Object.entries(SPOTS).flatMap(([place, spots]) =>
    spots.map(([kind, x, y], i) => ({
      ...{ id: `${place}-${i}`, kind: KINDS[kind], x, y },
    })),
  ),
  ...LAKESIDE.posts.map(({ place, kind, x, y }, i) => ({
    ...{ id: `${place}-${i}`, kind: KINDS[kind], x, y },
  })),
]
