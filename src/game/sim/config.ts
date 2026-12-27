import { DAY } from "@/src/outside/town/sim/hours"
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
  stories: { ...CONFIG.stories, fromDay: NEVER },
  phone: { ...CONFIG.phone, callsPerDay: { from: 1, to: 3 } },
  arrivals: {
    ...CONFIG.arrivals,
    later: { ...CONFIG.arrivals.later, extra: { from: 0, to: 1 } },
  },
}
