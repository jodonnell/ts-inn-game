import type { LootId } from "@/src/outside/town/sim/place"
import type { Thing } from "./state"

/* How the evenings in the diner feel, in numbers. Times are in steps, of which a second has 20. */

const TILE = 3200

/** So many days it goes on. */
export const DAYS = 2

/** How near one talks to somebody. */
export const REACH = 1.55 * TILE

/** While E is held the needle goes in, and has to stop between these two. After `lasts` it is too deep. */
// Between 1.4 and 1.9 seconds
export const SHOT = { from: 28, to: 38, lasts: 50 } as const

/** Two of what goes into the pot fill three bowls. */
export const POT = { least: 2, of: 2, gives: 3 } as const

export const SCRAP = 2

/** For how long one can be outdoors, after a night in this air. */
// A minute, and a minute and a half
export const OUTDOORS = { bad: 1200, clean: 1800 } as const

/** Those who come to the door go that fast, and stay for so long if nobody talks to them. */
export const MEETING = { speed: 560, stays: 200 } as const

/** What somebody thinks who trusts one: the mechanic then has something to spare. */
export const TRUSTS = 2
export const SPARE_ROUNDS = 6

/** What each thing that is found is good for. All others are of no use to anybody in there. */
export const GOOD_FOR: Readonly<
  Partial<Record<LootId, readonly [what: Thing, many: number]>>
> = {
  ...{ food: ["food", 2], tins: ["food", 1], flour: ["food", 1] },
  ...{ medicine: ["medicine", 1], battery: ["battery", 1] },
  ...{ metal: ["metal", 1], wood: ["wood", 1] },
  ...{ littleFuel: ["fuel", 1], fuel: ["fuel", 2] },
  ...{ coffee: ["treat", 1], wine: ["treat", 1], book: ["treat", 1] },
  ...{ soap: ["treat", 1], comb: ["treat", 1], blanket: ["treat", 1] },
}

/** What time each part of a day begins at, in minutes after midnight. */
export const BEGINS = {
  ...{ leaving: 17 * 60 + 15, out: 18 * 60 + 40, evening: 22 * 60 + 30 },
  ...{ morning: 7 * 60, over: 7 * 60 },
} as const
/** And no trip gets later than this. */
export const LATEST = 26 * 60
