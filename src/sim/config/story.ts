import type { EndingPart } from "../ending"
import type { ScenePart } from "../scene"
import type { Strike } from "@/src/shared/sim/lightning"
import type { Spell } from "../storm"

/* What happens at set times: the opening scene, the first day, and its ending. */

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
    /**
     * From now on any number of things may go wrong at once, and before at most two. Then
     * all does, see pileUp.ts, as soon as somebody is in the lobby,
     */
    pileUp: 17 * 60,
    /** and by now also if nobody is. */
    pileUpBy: 17 * 60 + 30,
    /** So many steps after the goose a toilet runs over, and the mouse is back. */
    // 5 seconds, as the goose has bitten somebody
    toiletAfter: 100,
    // And 6 seconds after that
    mouseAfter: 220,
    /** How many steps are between two shouts about the toilet. */
    floodShoutEvery: 160,
    /** From now on nothing new goes wrong, and all is quiet once nothing is wrong. */
    quiet: 19 * 60 + 15,
  },
  /** The ending of the first day: see ending.ts. */
  // 36 seconds in all, an hour of the inn's
  ending: {
    /** When it begins, in minutes after midnight. */
    from: 20 * 60,
    /** How many steps each of its parts takes, but for the wait at the desk. */
    steps: {
      headlights: 50,
      comesIn: 95,
      // Also when nothing is said, as if they had a look at the key
      looks: 40,
      getsKids: 50,
      goesOut: 80,
      // Two beats
      quiet: 30,
      // Down the hallway, with time for three guests to look out one after another
      children: 330,
      // A breath. The music goes on right after it, for the title to be its end:
      black: 3,
      // three beats of it, and five, of 0.4 seconds, and there the last blow rings.
      word1: 24,
      word2: 40,
      word3: 100,
    } satisfies Readonly<Record<Exclude<EndingPart, "asks">, number>>,
    /**
     * How many steps they wait there for their key until they help themselves to it: with
     * no answer, and from when they have had one.
     */
    // 75 seconds, and 40 to fetch the key
    waits: { unanswered: 1500, answered: 800 },
    /** How they ring meanwhile, each from so many steps after they have begun to, */
    // Every 8 seconds, and then every 5.5 and every 4
    rings: [
      { from: 0, every: 160, dings: 4, apart: 4 },
      { from: 480, every: 110, dings: 6, apart: 4 },
      { from: 920, every: 80, dings: 9, apart: 4 },
    ],
    /** and how many steps after an answer they begin again. */
    ringsAgainAfter: 200,
  },
  /** The children in it, who are only drawn: see children.ts. */
  // All are in after 3.5 seconds. A player walks at 3.75 tiles a second, and runs faster.
  children: {
    count: 42,
    /** So many steps from one to the next as they pour in. */
    apart: 1.6,
    /** How fast they run at first, in tiles a second, and how much faster each second. */
    speed: 3.8,
    faster: 0.8,
    /** They run no faster than this. */
    most: 13,
  },
  /** When the children leave the morning after, in minutes after midnight: see morningAfter.ts. */
  // It takes them more than half an hour, some 28 seconds, and they are out by 9 AM.
  morningAfter: { leaves: 8 * 60 + 10 },
  /**
   * How frantic each moment of the first day is, from 0 to 1, which its music goes
   * by: see frenzy.ts.
   */
  frenzy: {
    /** Once a player has seen the walk-in at the desk, */
    guestSeen: 0.1,
    /** While there is a mouse about, */
    mouseLoose: 0.5,
    /** and once it is gone. */
    mouseGone: 0.25,
    /** While the mud lies about that the wind has blown in, */
    windy: 0.5,
    /** and once it is swept up. */
    windSwept: 0.35,
    /** While those who come in by day want a room, */
    crowd: 0.6,
    /** and once each has one, or has left. */
    crowdGone: 0.4,
    /** While the power is out, */
    powerOut: 0.7,
    /** and once it is back. */
    powerBack: 0.45,
    /** While the goose is about, */
    goose: 0.85,
    /** and once it is gone. */
    gooseGone: 0.5,
    /** In the evening, once nothing is wrong any more. */
    // The strings, and hardly more
    quiet: 0.05,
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
  /**
   * In a thunderstorm of a game's own weather the power goes out so many minutes after that is
   * at its worst and players are up, and by then at the latest: see weather.ts.
   */
  lightningCuts: { after: 60, by: 105 },
}
