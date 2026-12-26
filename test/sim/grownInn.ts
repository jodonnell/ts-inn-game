import { innWorld } from "@/src/sim/rooms"
import type { GameState } from "@/src/sim/state"
import { tick } from "@/src/sim/tick"
import { nextWing } from "@/src/sim/shop"
import { worldOf } from "@/src/sim/wings"
import { emptyInn } from "./sallysDay"
import { HOUR } from "./saturday"

/*
 * The inn on the day on which its first wing opens, right after that: nobody stays in it, and
 * all is done but for what the wing opens with. See wings.ts.
 */

export const WING = nextWing(innWorld, {})!
/** What there is to know of it before. */
export const wing = innWorld.wings![WING]
export const DAY_OPENED = 4

/** The empty inn at noon of a day, with the wing bought for one, or not at all. */
export const innWithWing = (
  day: number,
  opensOn: number | null,
): GameState => ({
  ...emptyInn(day, 12 * HOUR),
  ...(opensOn !== null && { wings: { [WING]: { opensOn } } }),
})

export const grownState = tick(
  innWorld,
  innWithWing(DAY_OPENED, DAY_OPENED),
  {},
)
export const grownInn = worldOf(innWorld, grownState)
