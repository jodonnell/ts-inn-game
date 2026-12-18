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
