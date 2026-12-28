import type { Point } from "@/src/shared/sim/places"
import type { Plan } from "./plan"
import type { Piece, PlaceId, Side, ThingKind, TownThing } from "./kinds"
import { isInPiece, placeAt } from "./places"

/*
 * Where things can lie: in, on and under what stands about. What does lie there is for the
 * rules of a night to say.
 */

const TILE = 3200

/** Of which sort a hiding place is, for what may be in it. */
export type FindIn =
  | "shelf"
  | "counter"
  | "luggage"
  | "crate"
  | "rubbish"
  | "machine"
  | "car"
  | "table"
  | "wardrobe"
  | "till"
  | "coffin"
  | "pram"

const HOLDS: Readonly<Partial<Record<ThingKind, FindIn>>> = {
  ...{ shelf: "shelf", bookcase: "shelf", counter: "counter" },
  ...{ reception: "counter", desk: "counter", altar: "counter" },
  ...{ suitcases: "luggage", trolley: "luggage", basket: "luggage" },
  ...{ crates: "crate", barrels: "crate", sack: "crate", barrow: "crate" },
  ...{ bin: "rubbish", machine: "machine", oven: "machine", washer: "machine" },
  ...{ popcorn: "machine", generator: "machine", car: "car", van: "car" },
  ...{ bus: "car", caravan: "car", table: "table", picnic: "table" },
  ...{ longTable: "table", stall: "counter", kiosk: "counter" },
  ...{ wardrobe: "wardrobe", bed: "wardrobe", deckchairHouse: "wardrobe" },
  ...{ cupboard: "wardrobe", fridge: "shelf", till: "till" },
  ...{ coffin: "coffin", pram: "pram" },
  ...{ lunchCounter: "counter", pies: "shelf", shopCounter: "counter" },
  ...{ workbench: "counter", dumpster: "rubbish", jukebox: "machine" },
  ...{ iceBox: "machine", truckCab: "car", ambulance: "car" },
  ...{ tomb: "coffin", hole: "crate", mausoleum: "wardrobe" },
}

/**
 * Rooms with something really good in them, and one way in only, which is as well the one
 * way out.
 */
export const VAULTS: readonly Readonly<{ room: Piece; door: Piece }>[] = [
  // Under the bells
  {
    room: { x: 33, y: 64, width: 5, depth: 4 },
    door: { x: 34, y: 67.9, width: 2, depth: 0.2 },
  },
  // Where the film is shown from
  {
    room: { x: 73, y: 40, width: 5, depth: 5 },
    door: { x: 72.9, y: 42, width: 0.2, depth: 2 },
  },
  // The Grand Hotel's larder
  {
    room: { x: 14, y: 5, width: 8, depth: 5 },
    door: { x: 17, y: 9.9, width: 2, depth: 0.2 },
  },
]

export type Find = Readonly<{
  /** The same every night. */
  id: string
  /** How good what lies there is, from 1 to 5. */
  good: number
  in: FindIn
  place: PlaceId | undefined
  /** Where it is, and where one stands to look, in units. */
  x: number
  y: number
  from: Readonly<{ x: number; y: number }>
}>

/** So far from it one stands, in tiles. */
const AWAY = 0.55
const WAYS: Readonly<Record<Side, readonly [x: number, y: number]>> = {
  ...{ north: [0, -1], south: [0, 1] },
  ...{ west: [-1, 0], east: [1, 0] },
}
const inUnits = ({ x, y }: Point): Point => ({
  ...{ x: Math.round(x * TILE), y: Math.round(y * TILE) },
})
const SIDES: readonly Side[] = ["south", "east", "west", "north"]

export const findsAmong = (
  { places, vaults }: Pick<Plan, "places" | "vaults">,
  things: readonly TownThing[],
  /** Whether one can stand there, with nothing up to the edge of the thing. */
  isFree: (at: Point, edge: Point) => boolean,
): readonly Find[] =>
  things.flatMap((thing) => {
    const kind = HOLDS[thing.kind]
    if (!kind) return []
    const { x, y, width, depth, faces } = thing
    const middle = { x: x + width / 2, y: y + depth / 2 }
    const [right, bottom] = [x + width, y + depth]
    const from = [faces, ...SIDES]
      .map((side) => {
        const [wayX, wayY] = WAYS[side]
        const edge = {
          x: wayX === 0 ? middle.x : wayX > 0 ? right : x,
          y: wayY === 0 ? middle.y : wayY > 0 ? bottom : y,
        }
        const off = (by: number) =>
          inUnits({ x: edge.x + wayX * by, y: edge.y + wayY * by })
        return { at: off(AWAY), edge: off(0.01) }
      })
      .find(({ at, edge }) => isFree(at, edge))?.at
    if (!from) return []
    const place = placeAt(places, middle)
    const isKept = vaults.some(({ room }) => isInPiece(room, middle))
    const good = Math.max(1, place?.danger ?? 1) + (isKept ? 1 : 0)
    return [
      {
        ...{ id: `${thing.kind} ${x} ${y}`, in: kind, from },
        ...{ place: place?.id, good: isKept ? Math.max(4, good) : good },
        ...{ x: Math.round(middle.x * TILE), y: Math.round(middle.y * TILE) },
      },
    ]
  })
