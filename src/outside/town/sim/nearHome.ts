import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Point, Rect } from "@/src/shared/sim/places"
import { isLookedForIn, LOOKED_FOR } from "./gives"
import type { LootId, Spot, TownMap } from "./place"
import { reachableIn, SQUARE } from "./reachable"

/* How far it is to things, by the way that one has to go. */

/** So near to a square one can search what is there, in squares. */
const REACH = 2

const squareOf = ({ x, y }: Point) =>
  `${Math.floor(x / SQUARE)} ${Math.floor(y / SQUARE)}`

const known = new WeakMap<TownMap, readonly (readonly [Point, number])[]>()

/** All squares that one can get to from the inn, with how many steps on foot it is there. */
const waysIn = (map: TownMap): readonly (readonly [Point, number])[] => {
  const before = known.get(map)
  if (before) return before
  const free = new Map(reachableIn(map).map((each) => [squareOf(each), each]))
  const [start] = map.home.starts
  const first = free.get(squareOf(start))
  const far = new Map<Point, number>(first ? [[first, 0]] : [])
  // A map is walked through with what is added meanwhile.
  for (const [{ x, y }, many] of far)
    for (const [right, down] of [
      ...([
        [1, 0],
        [-1, 0],
      ] as const),
      ...([
        [0, 1],
        [0, -1],
      ] as const),
    ]) {
      const next = { x: x + right * SQUARE, y: y + down * SQUARE }
      const there = free.get(squareOf(next))
      if (there && !far.has(there)) far.set(there, many + 1)
    }
  const all = [...far].map(
    ([at, many]) => [at, (many * SQUARE) / YARD.fighter.speed] as const,
  )
  known.set(map, all)
  return all
}

const isBeside = ({ x, y }: Point, spot: Rect) =>
  Math.hypot(
    Math.max(spot.x - x, 0, x - spot.x - spot.width),
    Math.max(spot.y - y, 0, y - spot.y - spot.height),
  ) <
  REACH * SQUARE

/** Where something can lie that one gets to and back from in so many steps outdoors. */
export const spotsWithin = (map: TownMap, steps: number): readonly Spot[] => {
  const near = waysIn(map).filter(([, far]) => 2 * far < steps)
  return map.spots.filter((spot) => near.some(([at]) => isBeside(at, spot)))
}

/** What of the small things lies there. */
export const smallThingsWithin = (
  map: TownMap,
  steps: number,
): readonly LootId[] => {
  const spots = spotsWithin(map, steps)
  return (Object.keys(LOOKED_FOR) as LootId[]).filter((what) =>
    spots.some((spot) => isLookedForIn(map, spot, what)),
  )
}
