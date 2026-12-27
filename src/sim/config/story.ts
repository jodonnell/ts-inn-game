import type { ScenePart } from "../scene"
import type { Spell, Strike } from "../storm"

/* What happens at set times: the opening scene, and the first day. */

const FIRST_STRIKES: readonly Strike[] = []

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
  /** The opening scene: see scene.ts. */
  // 23.5 seconds in all
  scene: {
    /** How many steps each of its parts takes. */
    steps: {
      bell: 40,
      thunder: 50,
      moreBells: 30,
      dark: 30,
      // Its thunder comes as it ends: 1 second
      lightning: 20,
      secondThunder: 30,
      shout: 30,
      // 7.5 seconds, to read it in either language, also slowly
      texts: 150,
      getUp: 30,
    } satisfies Readonly<Record<ScenePart, number>>,
    /** How many steps there are from the second ring of the bell to the third. */
    // 0.7 seconds: someone is getting impatient
    ringsApart: 14,
    /** How many steps before the first thunder its lightning is. */
    // 0.6 seconds, so it is right outside
    clapAfter: 12,
  },
  /** When each thing goes wrong on the first day, in minutes after midnight: see firstDay.ts. */
  firstDay: {
    /** The wind, from now on, as soon as a player is in the lobby, */
    // It is over before the crowd comes: see arrivals.
    wind: 11 * 60 + 30,
    /** and by now also if guests are in the doorway, or something else is still wrong. */
    windBy: 13 * 60,
    /** How many steps it rises for before the door flies open. */
    // 1.6 seconds
    gustSteps: 32,
    /** How many steps apart gusts are for as long as the door is open, */
    // 8 seconds
    gustEvery: 160,
    /** and when it dies down by itself. */
    windOver: 15 * 60,
    /** By now those who come in by day are there, whatever else is still wrong: see `arrivals`. */
    crowdBy: 14 * 60 + 30,
    /** The power goes out from now on, once all that was wrong before is dealt with, */
    powerOut: 15 * 60 + 30,
    /** and by now even if it isn't. */
    powerBy: 16 * 60 + 15,
    /** From now on nothing new goes wrong, and all is quiet once nothing is wrong. */
    quiet: 19 * 60 + 15,
  },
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
    /**
     * Lightning at set moments of play, in order. After it, it strikes by chance.
     */
    // None: the opening scene has its own, and chance leaves 13 seconds after it
    firstStrikes: FIRST_STRIKES,
    /** A whole number that all the chance in it comes from. */
    // A near one first, some near ones all day, and only far ones by the end
    seed: 2610,
  },
  /** When it rains on later days, and how: see storm.ts. After the last there is none. */
  weather: WEATHER,
}
