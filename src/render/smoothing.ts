import { CONFIG } from "@/src/sim/config"
import type { Place, Point } from "@/src/sim/world"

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
        x: previous.x + (current.x - previous.x) * alpha,
        y: previous.y + (current.y - previous.y) * alpha,
      }
    : current

/** From one point towards another in a straight line, but no further than this. */
export const goTowards = (from: Point, to: Point, most: number): Point => {
  const [x, y] = [to.x - from.x, to.y - from.y]
  const far = Math.hypot(x, y)
  if (far <= most) return to
  return { x: from.x + (x / far) * most, y: from.y + (y / far) * most }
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
  const turns = (to - from) / (2 * Math.PI)
  const left = (turns - Math.round(turns)) * 2 * Math.PI
  const still = left * Math.exp(-seconds / TURNING)
  return Math.abs(still) < FACING ? to : to - still
}
