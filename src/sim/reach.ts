import type { Config } from "./config"
import type { Point, Rect } from "./world"

/*
 * Distances are compared by their squares, which are exact for whole units,
 * where the distances themselves would round.
 */

/** How far one point is from another, squared. */
export const distanceSquared = (from: Point, to: Point) => {
  const [dx, dy] = [to.x - from.x, to.y - from.y]
  return dx * dx + dy * dy
}

/** How far a point is from the nearest edge, squared, or 0 inside it. */
const squaredToEdge = ({ x, y }: Point, rect: Rect) => {
  const dx = Math.max(rect.x - x, 0, x - (rect.x + rect.width))
  const dy = Math.max(rect.y - y, 0, y - (rect.y + rect.height))
  return dx * dx + dy * dy
}

/** How far it is from the centre, squared. Doubled first, to stay whole. */
const squaredToCentre = ({ x, y }: Point, rect: Rect) => {
  const dx = 2 * (rect.x - x) + rect.width
  const dy = 2 * (rect.y - y) + rect.height
  return dx * dx + dy * dy
}

/** Whether something is so far from here at most: its nearest edge counts. */
export const isNear = (point: Point, thing: Rect, distance: number) =>
  squaredToEdge(point, thing) <= distance ** 2

/** Whether something can be used from here. */
export const isInReach = (point: Point, thing: Rect, { reach }: Config) =>
  isNear(point, thing, reach)

/** Whether a point is in an area, or on its edge. */
export const isWithin = (point: Point, area: Rect) =>
  squaredToEdge(point, area) === 0

/** The one with the nearest centre. The first listed wins a tie. */
export const nearest = <T extends Rect>(
  point: Point,
  things: readonly T[],
): T | undefined =>
  things.toSorted(
    (a, b) => squaredToCentre(point, a) - squaredToCentre(point, b),
  )[0]

/**
 * The thing to use from here. Reach is to its nearest edge, but of several in
 * reach it is the one with the nearest centre.
 */
export const nearestInReach = <T extends Rect>(
  point: Point,
  things: readonly T[],
  config: Config,
): T | undefined =>
  nearest(
    point,
    things.filter((thing) => isInReach(point, thing, config)),
  )
