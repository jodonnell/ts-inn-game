import { farBetween } from "@/src/outside/combat/sim/yard/geometry"
import { nearby } from "@/src/outside/combat/sim/yard/nearby"
import { YARD } from "@/src/outside/combat/sim/yard/numbers"
import type { Point } from "@/src/shared/sim/places"
import type { TownMap } from "./place"

/* Where one can get to in the town. */

/** How large the squares are of which one knows whether one gets there. */
export const SQUARE = 1600

const RADIUS = YARD.fighter.radius
/** Whether somebody can stand there. */
const isFreeAt = ({ things }: TownMap, { x, y }: Point): boolean =>
  !nearby(
    things,
    ...([x - RADIUS, y - RADIUS, x + RADIUS, y + RADIUS] as const),
  ).some(
    (thing) =>
      Math.hypot(
        Math.max(thing.x - x, 0, x - thing.x - thing.width),
        Math.max(thing.y - y, 0, y - thing.y - thing.height),
      ) < RADIUS,
  )

const known = new WeakMap<TownMap, readonly Point[]>()

/** The middles of all squares that one can walk to from the inn, worked out once for a map. */
export const reachableIn = (map: TownMap): readonly Point[] => {
  const before = known.get(map)
  if (before) return before
  const across = Math.floor(map.size.width / SQUARE)
  const down = Math.floor(map.size.height / SQUARE)
  const middle = (i: number): Point => ({
    x: ((i % across) + 0.5) * SQUARE,
    y: (Math.floor(i / across) + 0.5) * SQUARE,
  })
  const isFree = (i: number) => isFreeAt(map, middle(i))
  const [start] = map.home.starts
  const first =
    Math.floor(start.y / SQUARE) * across + Math.floor(start.x / SQUARE)
  const been = new Set([first])
  // A set is walked through with what is added meanwhile.
  for (const i of been) {
    const x = i % across
    const next = [
      ...(x > 0 ? [i - 1] : []),
      ...(x < across - 1 ? [i + 1] : []),
      ...[i - across, i + across],
    ]
    for (const each of next)
      if (each >= 0 && each < across * down && !been.has(each) && isFree(each))
        been.add(each)
  }
  const all = [...been].map(middle)
  known.set(map, all)
  return all
}

/** The nearest place to this one that somebody can get to. */
export const nearestTo = (
  map: TownMap,
  { x, y }: Point,
  /** Which places will do. */
  isFine: (at: Point) => boolean = () => true,
): Point => {
  let best = map.home.starts[0]
  let least = Infinity
  for (const each of reachableIn(map)) {
    const far = farBetween(each, { x, y })
    if (far < least && isFine(each)) [best, least] = [each, far]
  }
  const isThere = least < SQUARE && isFine({ x, y }) && isFreeAt(map, { x, y })
  return isThere ? { x, y } : best
}
