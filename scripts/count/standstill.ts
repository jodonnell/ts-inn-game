import { UNITS_PER_TILE } from "@/src/shared/sim/pace"
import type { Place } from "@/src/sim/world"

/** Who gets no further than this only fidgets. */
const FIDGETS = 2 * UNITS_PER_TILE

/** Whether somebody has been in one place for more than so many steps, which nobody is who isn't stuck. */
export class Standstill {
  private from: Place | null = null
  private since = 0

  constructor(private readonly most: number) {}

  /** Where they are in this step, or null while they lie in bed. */
  sees(place: Place | null, step: number): boolean {
    const { from } = this
    const isThere =
      from !== null &&
      place !== null &&
      Math.hypot(place.x - from.x, place.y - from.y) <= FIDGETS
    if (!isThere) [this.from, this.since] = [place, step]
    return step - this.since > this.most
  }
}
