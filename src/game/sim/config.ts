import { DAY } from "@/src/outside/town/sim/hours"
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
  // One stays up for as long as the front door is open.
  bedtime: {
    ...CONFIG.bedtime,
    falls: {
      ...CONFIG.bedtime.falls,
      ...{ warnsAt: DAY.closes - 60, at: DAY.closes },
    },
  },
  // The game on top draws what a day brings: see events/draw.ts.
  troubles: { ...CONFIG.troubles, fromDay: NEVER },
  // They are found out there, and live at the inn: see residents.ts. Only Mortimer isn't, as Ramona does his work too.
  residentStaff: ["sally", "lyle", "auguste", "ramona", "mortimer"],
  /**
   * Who asks for a room waits for longer, as one may be out: an ordinary guest for a trip of
   * a minute and a half, and an easygoing one while somebody sleeps off a fall after a short one. A
   * hurried one is gone by then. While two play all of them are a third less patient.
   */
  // A trip of a minute takes 96 minutes of the clock, and a fall three hours.
  personalities: {
    easygoing: {
      ...{ ...CONFIG.personalities.easygoing, patience: 240 },
      ...{ impatientAt: 120, angryAt: 200 },
    },
    ordinary: {
      ...{ ...CONFIG.personalities.ordinary, patience: 150 },
      ...{ impatientAt: 75, angryAt: 120 },
    },
    hurried: {
      ...{ ...CONFIG.personalities.hurried, patience: 80 },
      ...{ impatientAt: 40, angryAt: 64 },
    },
  },
  phone: { ...CONFIG.phone, callsPerDay: { from: 1, to: 3 } },
  // Nobody orders food to their room.
  breakfast: { ...CONFIG.breakfast, ordersFrom: NEVER },
  supper: { ...CONFIG.supper, orders: { from: NEVER, to: NEVER + 1 } },
  arrivals: {
    ...CONFIG.arrivals,
    // One or two more than there are rooms, for one to choose by what they offer: see barter.ts.
    extra: { from: 1, to: 3 },
    // Two or three: so there is somebody in the morning who stays, and could fall ill.
    nights: { from: 2, to: 4 },
    // Nobody is sent off after one night to have somebody pay each day: there are too few rooms for it.
    leaving: { ...CONFIG.arrivals.leaving, atLeast: 0 },
  },
}
