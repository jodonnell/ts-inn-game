import { CONFIG } from "@/src/sim/config"
import type { Config } from "@/src/sim/config"
import { roundThings } from "@/src/sim/ways"
import { roomAt, type Place, type Point, type World } from "@/src/sim/world"
import { lerp } from "@/src/shared/render/easing"

/**
 * Where to draw someone who was at one place in the last state, if they were
 * there at all, and is at another now. `alpha` is how far the frame is from the
 * one to the other, from 0 to 1. Nobody walks a tile in a step, so a jump that
 * long, as through a door, is never smoothed.
 */
export const placeBetween = (
  previous: Place | undefined,
  current: Place,
  alpha: number,
): Place =>
  previous &&
  Math.hypot(current.x - previous.x, current.y - previous.y) <=
    CONFIG.unitsPerTile
    ? {
        x: lerp(previous.x, current.x, alpha),
        y: lerp(previous.y, current.y, alpha),
      }
    : current

export const distance = (from: Point, to: Point) =>
  Math.hypot(to.x - from.x, to.y - from.y)

/** From one point towards another in a straight line, but no further than this. */
const goTowards = (from: Point, to: Point, most: number): Point => {
  const far = distance(from, to)
  if (far <= most) return to
  return {
    x: from.x + ((to.x - from.x) / far) * most,
    y: from.y + ((to.y - from.y) / far) * most,
  }
}

/**
 * From one point towards another by the shortest way round what stands in their
 * room, but no further than this.
 */
export const goRound = (
  world: World,
  from: Point,
  to: Point,
  most: number,
  config: Config,
): Point => {
  const room = roomAt(world, from)
  // Through a door it is straight on.
  if (roomAt(world, to) !== room) return goTowards(from, to, most)
  let [at, left] = [from, most]
  while (distance(at, to) > 0) {
    const corner = roundThings(world, room, at, to, config)
    const far = distance(at, corner)
    if (far === 0 || far >= left) return goTowards(at, corner, left)
    at = corner
    left -= far
  }
  return to
}

/** How far it is from facing one way to facing another, the short way round. */
export const turnBetween = (from: number, to: number) => {
  const turns = (to - from) / (2 * Math.PI)
  return (turns - Math.round(turns)) * 2 * Math.PI
}

/** In this many seconds someone turns two thirds of the way. */
const TURNING = 0.065
/** Less than this can't be seen, so they are there. */
const FACING = 0.005

/**
 * The way someone faces after so many seconds, who faced one way and wants to
 * face another: in radians from south, to the east.
 */
export const turnTowards = (
  from: number,
  to: number,
  seconds: number,
): number => {
  const still = turnBetween(from, to) * Math.exp(-seconds / TURNING)
  return Math.abs(still) < FACING ? to : to - still
}
