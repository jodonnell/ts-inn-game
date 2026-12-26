import type { Config } from "@/src/sim/config"
import { isWithin } from "@/src/sim/reach"
import type { Floor, Point, Rect, RoomMap } from "@/src/sim/world"
import type { Area, Corner } from "@/src/shared/render/shapes"

/*
 * Sums with what things cover of the floor, in tiles.
 */

/** What a rectangle of the map covers, in tiles. */
export const areaOf = (rect: Rect, { unitsPerTile }: Config): Area => ({
  x: rect.x / unitsPerTile,
  z: rect.y / unitsPerTile,
  width: rect.width / unitsPerTile,
  depth: rect.height / unitsPerTile,
})

/** What something of this size on the map covers, with its middle at the origin. */
export const areaRound = (
  { width, height }: Pick<Rect, "width" | "height">,
  config: Config,
): Area => areaOf({ x: -width / 2, y: -height / 2, width, height }, config)

/** The corners of an area, for `flat`. */
export const rectangle = ({ x, z, width, depth }: Area): Corner[] => [
  [x, z],
  [x + width, z],
  [x + width, z + depth],
  [x, z + depth],
]

export const middleOf = ({ x, z, width, depth }: Area) => ({
  x: x + width / 2,
  z: z + depth / 2,
})

/** The area without this much of it along its edges. */
export const inset = ({ x, z, width, depth }: Area, by: number): Area => ({
  x: x + by,
  z: z + by,
  width: width - 2 * by,
  depth: depth - 2 * by,
})

/** The area from one corner to the other. */
export const between = (
  west: number,
  north: number,
  east: number,
  south: number,
): Area => ({ x: west, z: north, width: east - west, depth: south - north })

/** What two areas share, if anything. */
export const overlap = (one: Area, other: Area): Area | null => {
  const shared = between(
    Math.max(one.x, other.x),
    Math.max(one.z, other.z),
    Math.min(one.x + one.width, other.x + other.width),
    Math.min(one.z + one.depth, other.z + other.depth),
  )
  return shared.width > 0 && shared.depth > 0 ? shared : null
}

/** The smallest area with all of these in it. */
export const around = (areas: readonly Area[]): Area =>
  between(
    Math.min(...areas.map(({ x }) => x)),
    Math.min(...areas.map(({ z }) => z)),
    Math.max(...areas.map(({ x, width }) => x + width)),
    Math.max(...areas.map(({ z, depth }) => z + depth)),
  )

/** What is left of an area without what it shares with another, in pieces. */
export const without = (area: Area, cut: Area): Area[] => {
  const shared = overlap(area, cut)
  if (!shared) return [area]
  const [east, south] = [area.x + area.width, area.z + area.depth]
  const [cutEast, cutSouth] = [shared.x + shared.width, shared.z + shared.depth]
  return [
    between(area.x, area.z, east, shared.z),
    between(area.x, cutSouth, east, south),
    between(area.x, shared.z, shared.x, cutSouth),
    between(cutEast, shared.z, east, cutSouth),
  ].filter(({ width, depth }) => width > 1e-9 && depth > 1e-9)
}

/** What is left of these areas without any of those. */
export const withoutAll = (
  areas: readonly Area[],
  cuts: readonly Area[],
): Area[] =>
  cuts.reduce<Area[]>(
    (left, cut) => left.flatMap((area) => without(area, cut)),
    [...areas],
  )

/** The kind of floor before something on a wall, which is at the edge of it. */
export const floorBefore = ({ floors }: RoomMap, spot: Point): Floor["kind"] =>
  floors.find((floor) => isWithin(spot, floor))?.kind ?? "hallway"
