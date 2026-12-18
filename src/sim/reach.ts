import type { Config } from "./config"
import type { Point, Rect } from "./world"

/*
 * Distances are compared by their squares, which are exact for whole units,
 * where the distances themselves would round.
 */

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

/**
 * The thing to use from here. As in the old game, reach is to its nearest
 * edge, but of several in reach it is the one with the nearest centre. The
 * first listed wins a tie.
 */
export const nearestInReach = <T extends Rect>(
  point: Point,
  things: readonly T[],
  config: Config,
): T | undefined =>
  things
    .filter((thing) => squaredToEdge(point, thing) <= config.reach ** 2)
    .toSorted(
      (a, b) => squaredToCentre(point, a) - squaredToCentre(point, b),
    )[0]
