import type { LootId, RescuedId } from "../place"
import type { Ground } from "./ground"
import type { House, Opening, Piece, Place, Side, TownThing } from "./kinds"
import type { Post } from "./posts"

/*
 * A part of a town that knows nothing of where it is: all of it is in tiles, from a corner of
 * its own. `partAt` puts it into a map.
 */

type Spot = Readonly<{ x: number; y: number }>

type Lying = Readonly<{ of: Spot & { kind: string }; what: LootId }>

export type Part = Readonly<{
  houses: readonly House[]
  ground: readonly Ground[]
  things: readonly TownThing[]
  places: readonly Place[]
  posts: readonly Post[]
  /** What always lies in something of it, by the kind and the place of that, */
  always?: readonly Lying[]
  /** and what does once it is needed at the inn. */
  whenNeeded?: readonly Lying[]
  vaults?: readonly Readonly<{ room: Piece; door: Piece }>[]
  /** Who is shut in there. */
  people?: Readonly<Partial<Record<RescuedId, Spot>>>
}>

export const door = (side: Side, at: number, wide = 2): Opening => ({
  ...{ side, at, wide, is: "door" },
})
export const windows = (
  side: Side,
  wide: number,
  ...all: readonly number[]
): readonly Opening[] => all.map((at) => ({ side, at, wide, is: "window" }))

/** Without what is left over from adding fractions, as ids are made of these. */
const exact = (tiles: number) => Math.round(tiles * 1000) / 1000

/** Something that is so far from the corner of its part, where that has this corner. */
export const moved = <T extends Spot>(what: T, by: Spot): T => ({
  ...what,
  ...{ x: exact(what.x + by.x), y: exact(what.y + by.y) },
})

export const partAt = (corner: Spot, part: Part): Part => {
  const put = <T extends Spot>(what: T) => moved(what, corner)
  return {
    houses: part.houses.map((house) => ({
      ...put(house),
      ...(house.walls && { walls: house.walls.map(put) }),
    })),
    ground: part.ground.map(put),
    things: part.things.map(put),
    places: part.places.map((place) => ({
      ...place,
      ...{ area: put(place.area), at: put(place.at) },
    })),
    posts: part.posts.map(put),
    always: part.always?.map(({ of, what }) => ({ of: put(of), what })),
    whenNeeded: part.whenNeeded?.map(({ of, what }) => ({ of: put(of), what })),
    vaults: part.vaults?.map(({ room, door }) => ({
      ...{ room: put(room), door: put(door) },
    })),
    ...(part.people && {
      people: Object.fromEntries(
        Object.entries(part.people).map(([who, at]) => [who, put(at)]),
      ),
    }),
  }
}
