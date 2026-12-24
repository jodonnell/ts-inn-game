import type { Config } from "@/src/sim/config"
import type { Place } from "@/src/sim/world"
import type { Frame } from "./frame"
import { distance, placeBetween, turnTowards } from "./smoothing"
import { toSpace } from "./space"

/*
 * How an animal gets from where it was in one state to where it is in the next: what
 * the mouse and the goose share.
 */

/** How far a place is to the left of who faces this way, as an angle. */
export const leftOf = (from: Place, heading: number, to: Place): number => {
  const way = Math.atan2(to.x - from.x, to.y - from.y)
  const turns = (way - heading) / (2 * Math.PI)
  return (turns - Math.round(turns)) * 2 * Math.PI
}

/** One animal's. It has to be asked for every picture, as it goes on from the one before. */
export const createTrack = (config: Config) => {
  let [heading, walked, last] = [0, 0, 0]
  return (
    { previous, current, alpha }: Frame,
    from: Place,
    to: Place,
    seconds: number,
    /** What it turns to while it stands, if there is anything. */
    faces?: Place,
  ) => {
    const passed = Math.max(0, seconds - last)
    last = seconds
    const far = distance(from, to) / config.unitsPerTile
    const steps = Math.max(1, current.step - previous.step)
    const pace = (far * config.stepsPerSecond) / steps
    const ahead = far > 0 ? to : faces
    const start = far > 0 ? from : to
    if (ahead && distance(start, ahead) > 0) {
      const way = Math.atan2(ahead.x - start.x, ahead.y - start.y)
      heading = turnTowards(heading, way, passed)
    }
    walked += pace * passed
    const { x, z } = toSpace(placeBetween(from, to, alpha), 0, config)
    return { x, z, heading, walked, pace }
  }
}
