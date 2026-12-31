import type { TwistedId } from "@/src/outside/combat/sim/yard/arena"
import { along, farBetween, TURN } from "@/src/outside/combat/sim/yard/geometry"
import { nearby } from "@/src/outside/combat/sim/yard/nearby"
import { arenasOf } from "@/src/outside/town/sim/arenas"
import { mapOf } from "@/src/outside/town/sim/theMap"
import type { Point, Rect } from "@/src/shared/sim/places"

/* Where one who hunts can stand: not in a car, a fir or a wall. */

const TILE = 3200
/** Wide enough for the widest of them */
const WIDE = 0.35 * TILE
/** They look so far for a place, in steps of this, and so many ways from there. */
const [LOOKS, STEP, WAYS] = [8 * TILE, TILE / 2, 16]

/** Whether it stands so near to there, or right there: its edge is part of it. */
const isBy = (thing: Rect, { x, y }: Point, far: number) =>
  x >= thing.x - far &&
  x <= thing.x + thing.width + far &&
  y >= thing.y - far &&
  y <= thing.y + thing.height + far

/** What stands so near to there, or right there. */
const thingsBy = (map: TwistedId, at: Point, far: number) =>
  nearby(
    arenasOf(mapOf(map)).ways.things,
    ...([at.x - far, at.y - far, at.x + far, at.y + far] as const),
  ).filter((thing) => isBy(thing, at, far))

const isFree = (map: TwistedId, at: Point) =>
  thingsBy(map, at, WIDE).length === 0

/** The nearest place to there where one can stand: itself, if one can. */
export const standBy = (map: TwistedId, at: Point): Point => {
  if (isFree(map, at)) return at
  for (let far = STEP; far <= LOOKS; far += STEP)
    for (let i = 0; i < WAYS; i += 1) {
      const by = along((i * TURN) / WAYS, far)
      const next = { x: at.x + by.x, y: at.y + by.y }
      if (isFree(map, next)) return next
    }
  return at
}

/** Whether one is as near to there as one gets: right at the thing that it is in, or no further from it than that. */
export const isAsNear = (
  map: TwistedId,
  own: Point,
  at: Point,
  near: number,
): boolean => {
  const within = thingsBy(map, at, WIDE)
  if (within.length === 0) return false
  if (farBetween(own, at) < near) return true
  // What is only close by the thing, rather than in it, can be on its other side.
  if (!within.some((thing) => isBy(thing, at, 0))) return false
  const beside = thingsBy(map, own, 2 * WIDE)
  return within.some((thing) => beside.includes(thing))
}
