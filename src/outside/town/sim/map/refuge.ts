import { DINER_AT } from "./roadsideTown"
import { moved } from "./part"
import { isInPiece } from "./places"
import type { Piece, TownThing } from "./kinds"
import type { Plan } from "./plan"
import { ROADSIDE } from "./roadside"
import { standing, type Row } from "./things"

/*
 * The same town, for those who hold out in the diner: it is their home, with cots where
 * booths were and a fire on its floor. All of its places are from the corner of the diner's part on.
 */

const here = <T extends Readonly<{ x: number; y: number }>>(what: T): T =>
  moved(what, DINER_AT)

const diner = ROADSIDE.houses.find(({ id }) => id === "diner")!
const { x, y, width, depth } = diner
/** Its lot too, for nobody to stand before the door as one comes out. */
const AROUND: Piece = {
  x: x - 4,
  y: y - 5,
  width: width + 8,
  depth: depth + 11,
}

/** Where booths were: all of its east end, and one in the west. */
const CLEARED = [
  here({ x: 17.7, y: 24.8, width: 7, depth: 2 }),
  here({ x: 11.4, y: 24.8, width: 2.4, depth: 2 }),
]

const ROWS: readonly Row[] = [
  ["fireBarrel", 15.4, 22.9, 1.1, 1.1],
  ["crateSeat", 14.3, 23.15, 0.6, 0.6, "e"],
  ["crateSeat", 17.1, 23.6, 0.6, 0.6, "w"],
  // Beds in the booths, whose backs are left between them
  ["bedroll", 11.5, 24.6, 1, 2.2, "s"],
  ["bedroll", 12.8, 24.6, 1, 2.2, "s"],
  ["boothBack", 17.88, 25, 0.24, 1.8],
  ["bedroll", 18.4, 24.4, 1, 2.2, "s"],
  ["bedroll", 19.7, 24.6, 1, 2.2, "s"],
  ["boothBack", 20.88, 25, 0.24, 1.8],
  ["bedroll", 23.6, 23.6, 1, 2.2, "s"],
  // What cleans their air
  ["airMachine", 22.9, 19.4, 1.8, 1.4],
  // What they have, behind the counter
  ["storeShelf", 17.6, 19.22, 3, 0.5],
  ["toolBench", 7.9, 19.22, 2.4, 0.75],
]

/** Where everything is that somebody does something at, in tiles. */
export const REFUGE = {
  /** One's own cot, the one of who is ill, and the fire. */
  bed: here({ x: 18.9, y: 25.5 }),
  sickbed: here({ x: 24.1, y: 24.7 }),
  fire: here({ x: 15.95, y: 23.45 }),
  machine: here({ x: 23.8, y: 20.1 }),
  /** Before the shelf with all that there is. */
  shelf: here({ x: 19.1, y: 20.3 }),
  /** Before the bench at which things are made. */
  bench: here({ x: 9.1, y: 20.45 }),
  /** Just inside, for who comes home, */
  inside: here({ x: 16, y: 25.5 }),
  door: here({ x: 16, y: 26.5 }),
  /** and beside one's cot, for who gets up. */
  beside: here({ x: 18.6, y: 23.8 }),
} as const

const isCleared = (thing: TownThing) =>
  CLEARED.some((each) => isInPiece(each, thing))
const ambulance = ROADSIDE.things.find(({ kind }) => kind === "ambulance")!

export const REFUGE_TOWN: Plan = {
  ...ROADSIDE,
  id: "refuge",
  houses: ROADSIDE.houses.map((house) =>
    house === diner
      ? // The back door is nailed shut.
        {
          ...house,
          openings: house.openings.filter(
            ({ is, side }) => is !== "door" || side === "south",
          ),
        }
      : house,
  ),
  things: [
    ...ROADSIDE.things.filter((thing) => !isCleared(thing)),
    ...standing(ROWS).map(here),
  ],
  posts: ROADSIDE.posts.filter((post) => !isInPiece(AROUND, post)),
  livedIn: diner,
  always: {
    ...ROADSIDE.always,
    [`ambulance ${ambulance.x} ${ambulance.y}`]: "medicine",
  },
  door: here({ x: 15, y: 26, width: 2, depth: 1 }),
  starts: [here({ x: 15.6, y: 28.3 }), here({ x: 16.6, y: 28.3 })],
}
