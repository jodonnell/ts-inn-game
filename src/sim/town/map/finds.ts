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
    door: { x: 34, y: 67.9, width: 1.8, depth: 0.2 },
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
const SIDES: readonly Side[] = ["south", "east", "west", "north"]

export const findsAmong = (
  things: readonly TownThing[],
  isFree: (x: number, y: number, radius: number) => boolean,
): readonly Find[] =>
  things.flatMap((thing) => {
    const kind = HOLDS[thing.kind]
    if (!kind) return []
    const { x, y, width, depth, faces } = thing
    const middle = { x: x + width / 2, y: y + depth / 2 }
    const from = [faces, ...SIDES]
      .map(
        (side) =>
          ({
            north: { x: middle.x, y: y - AWAY },
            south: { x: middle.x, y: y + depth + AWAY },
            west: { x: x - AWAY, y: middle.y },
            east: { x: x + width + AWAY, y: middle.y },
          })[side],
      )
      .map((at) => ({ x: Math.round(at.x * TILE), y: Math.round(at.y * TILE) }))
      .find((at) => isFree(at.x, at.y, 1050))
    if (!from) return []
    const place = placeAt(middle)
    const isKept = VAULTS.some(({ room }) => isInPiece(room, middle))
    const good = Math.max(1, place?.danger ?? 1) + (isKept ? 1 : 0)
    return [
      {
        ...{ id: `${thing.kind} ${x} ${y}`, in: kind, from },
        ...{ place: place?.id, good: isKept ? Math.max(4, good) : good },
        ...{ x: Math.round(middle.x * TILE), y: Math.round(middle.y * TILE) },
      },
    ]
  })
