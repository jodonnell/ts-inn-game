import { DAY } from "@/src/outside/town/sim/hours"
import { MINUTES_PER_DAY } from "@/src/shared/sim/pace"
import type { Spell } from "@/src/shared/sim/weather"
import { BLACKOUT } from "@/src/sim/blackout"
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

/** By which of them a game goes: one without a town is the inn as it is by itself. */
export const configOf = (state: object): Config =>
  "town" in state && state.town ? TOWN_CONFIG : CONFIG

const stepsOf = (seconds: number) =>
  Math.round(seconds * TOWN_CONFIG.stepsPerSecond)
const ASLEEP = stepsOf(3.5)

/** What a game may open with, before the first morning: see opening.ts. */
export const OPENING = {
  /** What time it looks like, in minutes after midnight, and for how long that goes on. */
  ...{ evening: 22 * 60, goesOn: 5 * 60 },
  /** After so many steps in which they are seen asleep the power fails. */
  // 3.5 seconds
  fails: ASLEEP,
  /** From then on it is black, and they get up while nobody sees it. */
  black: ASLEEP + stepsOf(BLACKOUT.clunks.at(-1)!),
  /** After so many all is seen again as far as it can be, and they are awake. */
  wakes: ASLEEP + stepsOf(BLACKOUT.over + 1.1),
  /** How near one has to be to what lies in the lean-to, in tiles. */
  reach: 1.2,
  /** Who comes no nearer to where they are to go for so many steps is told where that is. */
  // 15 seconds
  astray: 300,
  /** The light of the next room comes on so long after that of the one before, for who sees it from afar. */
  spreads: 8,
  /**
   * What is seen once the sign is switched on, in steps from then: the picture goes black from
   * `leaves` on, and is outside from `cuts` on. It is on its way to the sign until `arrives`. That
   * says the name of the game: from `lights` on it lights up letter by letter, each `letters` after
   * the one before, goes out at `drops` and is all back at `blazes`. All is black from `fades` on.
   */
  title: {
    ...{ leaves: 20, cuts: 32, arrives: 104 },
    /** What the sign says, and so the name of the game: see gameName.ts. */
    spells: "VACANCY",
    ...{ lights: 122, letters: 6, drops: 168, blazes: 180 },
    ...{ fades: 276, lasts: 298 },
    /** A press before that is still the one at the switch. */
    holds: 12,
  },
} as const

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
