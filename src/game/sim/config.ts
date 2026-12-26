import { CONFIG, type Config } from "@/src/sim/config"

/** A day so far off that nobody gets to it. */
const NEVER = 100_000

/**
 * The inn as it is while one tries out the town: the usual work goes on, but there is little
 * of it, and nothing large happens. It is one object, as rules keep what they have worked out
 * by the config that it was for.
 */
export const TOWN_CONFIG: Config = {
  ...CONFIG,
  troubles: { ...CONFIG.troubles, fromDay: NEVER },
  stories: { ...CONFIG.stories, fromDay: NEVER },
  phone: { ...CONFIG.phone, callsPerDay: { from: 1, to: 3 } },
  arrivals: {
    ...CONFIG.arrivals,
    later: { ...CONFIG.arrivals.later, extra: { from: 0, to: 1 } },
  },
}
