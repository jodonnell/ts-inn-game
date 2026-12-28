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
  phone: { ...CONFIG.phone, callsPerDay: { from: 1, to: 3 } },
  arrivals: {
    ...CONFIG.arrivals,
    extra: { from: 0, to: 1 },
  },
}

/** What a game may open with, on the evening before the first morning: see opening.ts. */
export const OPENING = {
  /**
   * When it begins, in minutes after midnight. It goes on as late as `until`, and is then as
   * early again, so that it never gets light, and nobody has to go to bed.
   */
  ...{ begins: 21 * 60, until: DAY.closes - 90 },
  /** For so many minutes nobody has had any power as it does. */
  darkFor: 10,
  /** For how many steps all lie there while their eyes open. */
  // 6 seconds
  wakes: 120,
} as const
