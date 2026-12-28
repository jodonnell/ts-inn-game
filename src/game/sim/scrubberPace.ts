import { isOnBattery, isScrubbing } from "./air"
import { BATTERY, batteryOf } from "./scrubber"
import type { WholeState } from "./state"
import { burntIn } from "./surge"

/* How fast the scrubber runs, which is seen by its fan and heard by its hum. */

/** The battery shows and tells what it has left in so many parts. */
export const QUARTERS = 4

/** How many of them are begun, up to all of them. */
export const quartersLeft = (state: WholeState): number =>
  Math.ceil((QUARTERS * batteryOf(state)) / BATTERY.runs)

/** With as many quarters left in its battery, the last of them first. */
const ON_BATTERY = [0.5, 0.6, 0.7, 0.8]
/** The slowest that it runs. */
export const SLOWEST = ON_BATTERY[0]
/** While a surge has it work harder. */
const STRAINED = 1.3

/** As a share of how fast it usually runs, or 0 while it stands still. */
export const paceOf = (state: WholeState): number => {
  if (!isScrubbing(state)) return 0
  if (isOnBattery(state)) return ON_BATTERY[quartersLeft(state) - 1]
  return burntIn(state, 1) > 1 ? STRAINED : 1
}
