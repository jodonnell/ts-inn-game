import type { Spell } from "../storm"

/* What happens at set times: the weather. */

const HOUR = 60
/** When each day begins, in minutes after the game's first midnight: that is a Friday's. */
const SUNDAY = 2 * 24 * HOUR
const TUESDAY = 4 * 24 * HOUR

/** The weather after the first day, in order, and none of it at the same time as other. */
const WEATHER: readonly Spell[] = [
  // Rain, from noon to the evening. A little lighter than the storm, but as wet
  {
    ...{ from: SUNDAY + 12 * HOUR, full: SUNDAY + 13 * HOUR },
    ...{ clearsFrom: SUNDAY + 18 * HOUR, over: SUNDAY + 19.5 * HOUR },
    // Any less, and the sun would shine through it
    strength: 0.85,
  },
  // A thunderstorm in the afternoon
  {
    ...{ from: TUESDAY + 13 * HOUR, full: TUESDAY + 14 * HOUR },
    ...{ clearsFrom: TUESDAY + 17 * HOUR, over: TUESDAY + 18.5 * HOUR },
    strength: 1,
    // A far one first, and near ones from half past two on
    lightning: { seed: 14 },
    // With time to mend it before the evening, and to notice that the washer waits
    powerOut: { from: TUESDAY + 15 * HOUR, by: TUESDAY + 15.75 * HOUR },
  },
]

export const STORY = {
  /** The storm of the first day: see storm.ts. */
  storm: {
    /**
     * When it starts to clear and when it is over, in minutes after the game's
     * first midnight. More than a day of them is in the night after.
     */
    // From the end of the first day, over 11 minutes of play in, to 4:30 AM: just
    // before it gets light, about 3 minutes later
    clearsFrom: 24 * 60,
    over: 28 * 60 + 30,
    /** A whole number that all the chance in it comes from. */
    // A near one first, some near ones all day, and only far ones by the end
    seed: 2610,
  },
  /** When it rains on later days, and how: see storm.ts. After the last there is none. */
  weather: WEATHER,
  /**
   * In a thunderstorm of a game's own weather the power goes out so many minutes after that is
   * at its worst and players are up, and by then at the latest: see weather.ts.
   */
  lightningCuts: { after: 60, by: 105 },
}
