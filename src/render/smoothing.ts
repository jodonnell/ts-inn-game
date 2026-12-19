import type { Place } from "@/src/sim/world"

/**
 * Where to draw someone who was at one place in the last state, if they were
 * there at all, and is at another now. `alpha` is how far the frame is from the
 * one to the other, from 0 to 1. Going to another map is never smoothed.
 */
export const placeBetween = (
  previous: Place | undefined,
  current: Place,
  alpha: number,
): Place =>
  previous?.map === current.map
    ? {
        map: current.map,
        x: previous.x + (current.x - previous.x) * alpha,
        y: previous.y + (current.y - previous.y) * alpha,
      }
    : current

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
