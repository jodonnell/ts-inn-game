import type { PlaceId, Side, ThingKind, TownThing } from "./kinds"
import { placeAt } from "./places"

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
  ...{ tomb: "crate", hole: "crate", mausoleum: "wardrobe" },
}

export type Find = Readonly<{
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
    return [
      {
        ...{ in: kind, place: placeAt(middle)?.id, from },
        ...{ x: Math.round(middle.x * TILE), y: Math.round(middle.y * TILE) },
      },
    ]
  })
