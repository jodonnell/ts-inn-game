import { DAY } from "@/src/outside/town/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import type { Spell } from "@/src/shared/sim/weather"
import { CONFIG, type Config } from "@/src/sim/config"

/** A day so far off that nobody gets to it. */
const NEVER = 100_000

/**
 * How fast the inn goes on while everybody is out in the town, in percent of the usual. A minute
 * out there is an hour and a half of its clock, so with less a trip costs less of the day.
 */
export const INN_ALONE = 100

/**
 * The inn as it is while one tries out the town: the usual work goes on, but there is little
 * of it, and nothing large happens. It is one object, as rules keep what they have worked out
 * by the config that it was for.
 */
export const TOWN_CONFIG: Config = {
  ...CONFIG,
  // One stays up for as long as the front door is open.
  bedtime: {
    ...CONFIG.bedtime,
    falls: {
      ...CONFIG.bedtime.falls,
      ...{ warnsAt: DAY.closes - 60, at: DAY.closes },
    },
  },
  troubles: { ...CONFIG.troubles, fromDay: NEVER },
  phone: { ...CONFIG.phone, callsPerDay: { from: 1, to: 3 } },
  // Nobody orders food to their room.
  breakfast: { ...CONFIG.breakfast, ordersFrom: NEVER },
  supper: { ...CONFIG.supper, orders: { from: NEVER, to: NEVER + 1 } },
  arrivals: {
    ...CONFIG.arrivals,
    // One or two more than there are rooms, for one to choose by what they offer: see barter.ts.
    extra: { from: 1, to: 3 },
  },
}

const HOUR = 60
/** The day that a game in the town begins on. */
export const FIRST_DAY = 2
const NOON = FIRST_DAY * MINUTES_PER_DAY + 12 * HOUR

/**
 * The weather up to and with the first day, for everybody to learn the same: rain from noon on,
 * and a dry evening to go out in.
 */
export const FIRST_WEATHER: Readonly<{
  day: number
  spells: readonly Spell[]
}> = {
  day: FIRST_DAY,
  spells: [
    {
      ...{ is: "rain", from: NOON, full: NOON + HOUR },
      ...{ clearsFrom: NOON + 6 * HOUR, over: NOON + 7.5 * HOUR },
      ...{ strength: 0.85, seed: 1 },
    },
  ],
}

/** On these nights of a stroll it rains, all night long. */
export const WET_STROLLS: ReadonlySet<number> = new Set([2, 5, 7])
