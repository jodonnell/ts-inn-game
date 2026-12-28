/* The numbers of what a day at the inn may bring in a game with a town: see list.ts. */

export const EVENTS = {
  /** Something comes on so many days of a hundred, but never on the first of a game, */
  ...{ some: 50, fromDay: 1 },
  /** and none of those that were the last so many. */
  apart: 12,
} as const

/** What is told to everybody stays for so many steps. */
// 8 seconds
export const NOTE_LASTS = 160

/** How near one has to be to somebody to hear them, and who goes so far has heard enough, in tiles. */
export const HEARS = { from: 1.9, until: 3.2 } as const

/** Who has no mask: see noMask.ts. Times are in minutes after midnight. */
export const NO_MASK = {
  comes: { from: 8 * 60 + 30, to: 11 * 60 },
  /** Who isn't let in is gone by then, */
  gone: 18 * 60,
  /** and who is, is themselves again, and leaves at the latest. */
  ...{ isWell: 18 * 60 + 30, leaves: 21 * 60 + 30 },
  /** For so many steps they do each odd thing. */
  // 40 seconds
  lasts: 800,
  /** They look like one of so many. */
  looks: 8,
  gifts: ["littleFuel", "coffee", "flour"],
} as const

/** Who gets fuel out of the generator: see hose.ts. Times are in minutes after midnight. */
export const HOSE = {
  comes: { from: 22 * 60 + 20, to: 23 * 60 + 40 },
  /** They get so much of a day's fuel at most, in percent, */
  share: 50,
  /** which takes them so many steps. */
  // 50 seconds
  lasts: 1000,
  /** They lose a drop every so many tiles, */
  drips: 1.8,
  /** and so many at most, */
  drops: 40,
  /** and those are dry by then on the next day. */
  dry: 12 * 60,
  /** What they pay for it. */
  pays: 30,
} as const

/** Who doesn't come back from a short walk: see wentOut.ts. Times are in minutes after midnight. */
export const WENT_OUT = {
  comes: { from: 12 * 60, to: 13 * 60 + 30 },
  /** From when on it is told, */
  missed: 15 * 60 + 30,
  /** and when they come back by themselves, on the day that went before. */
  back: 27 * 60,
  /** They stand there until then, and leave. */
  leaves: 7 * 60 + 40,
  /** Every so many steps they step back from the wall for so many, and then up to it again. */
  stepsBack: { every: 240, for: 20 },
  /** What they give for being fetched, and for how many minutes they would. */
  ...{ pays: 45, thanksFor: 6 * 60 },
} as const

/** What came home in a box of food: see pantry.ts. Times are in minutes after midnight. */
export const PANTRY = {
  comes: { from: 20 * 60, to: 21 * 60 + 30 },
  /** It is about from then on until then, */
  about: { from: 20 * 60, until: 5 * 60 + 30 },
  /** eats then, */
  eats: 3 * 60,
  /** so many, */
  portions: 1,
  /** and that is told then. */
  told: 6 * 60 + 30,
  /** For so many steps it stays where it is before it goes on, */
  rests: 50,
  /** so many times as far as a guest in a step, and when it flees, */
  ...{ walks: 1, flees: 3 },
  /** which it does from who is as near as this, in tiles. */
  shy: 1.8,
  /** After so many times it curls up instead, */
  dashes: 3,
  /** for so many steps. */
  // 7 seconds
  curls: 140,
  /** From how far one can pick it up then, in tiles. */
  reach: 1.7,
} as const

/** The filter of the scrubber is full: see filter.ts. Times are in minutes after midnight. */
export const FILTER = {
  comes: { from: 10 * 60, to: 17 * 60 },
  /** For so many steps the scrubber still runs. */
  // An hour of the clock, or 38 seconds
  grace: 750,
  /** With a bigger filter that is so many times as long. */
  bigger: 2,
  /** Somebody holds E at it for so many. */
  // 10 seconds
  takes: 200,
} as const

/** A guest who falls ill: see fever.ts. Times are in minutes after midnight. */
export const FEVER = {
  /** The first comes on the third day, counted from 0, or on the next on which somebody can. */
  fromDay: 2,
  comes: { from: 10 * 60, to: 12 * 60 },
  /** Any other comes so many days after the last at the earliest, and as rarely as all else then. */
  apart: 12,
  /** By then on the next day it is too late, */
  until: 19 * 60,
  /** but a glass of water buys so many minutes, once. */
  water: 4 * 60,
  /** They are up again so many days after their medicine, and pay so much. */
  ...{ days: 2, pays: 120 },
  /** From when on they are better, each day. */
  betterAt: 7 * 60 + 30,
  /** The car drives up for so many steps before they get up, and off again for as many. */
  // 4 seconds
  drives: 80,
} as const

/** A friend whom nobody sees: see halloway.ts. Times are in minutes after midnight. */
export const HALLOWAY = {
  comes: { from: 13 * 60, to: 15 * 60 },
  /** It is asked for so many minutes, */
  waits: 3 * 60,
  /** and he leaves then, if he may stay, */
  leaves: 20 * 60 + 30,
  /** by a door that stands open for so many steps. */
  // 3 seconds
  door: 60,
  /** What lies on his seat then. */
  pays: 30,
} as const

/** Who comes in to ask for a room stands so far from the bell, from any door, and from another, in tiles. */
export const STANDS = { fromDesk: 2.6, fromDoor: 2.5, apart: 3 } as const

/** Two who both want a room: see twoGroups.ts. Times are in minutes after midnight. */
export const TWO_GROUPS = {
  comes: { from: 15 * 60 + 30, to: 18 * 60 },
  offers: ["fuel", "food", "medicine", "metal"],
  /** They wait for so many minutes. */
  waits: 4 * 60,
  looks: 8,
} as const

/** Who comes in to ask for something looks like one of so many: see visit.ts. */
export const VISIT = { looks: 8 } as const

/** Who can't stand others: see onlyOne.ts. Times are in minutes after midnight. */
export const ONLY_ONE = {
  comes: { from: 11 * 60, to: 12 * 60 + 30 },
  /** They wait for so many minutes, */
  waits: 3 * 60,
  /** and pay so much once it is late, */
  pays: 160,
  /** if nobody else has got a room until then. */
  until: 22 * 60,
} as const

/** Who wants their money back: see receipt.ts. Times are in minutes after midnight. */
export const RECEIPT = {
  comes: { from: 15 * 60, to: 16 * 60 + 30 },
  /** They stand there for so many minutes, */
  waits: 4 * 60,
  /** and tell another guest of it every so many. */
  // 24 seconds
  tells: 40,
  wants: 45,
} as const

/** Who take the inn for a diner: see noDiner.ts. Times are in minutes after midnight. */
export const NO_DINER = {
  comes: { from: 6 * 60 + 40, to: 7 * 60 + 30 },
  /** So many of them, who eat a portion each, */
  many: 3,
  /** and have waited for long enough by then: guests help themselves a little later. */
  gone: 9 * 60 + 10,
  /** They stand so far from the middle of the table at least, in tiles. */
  fromTable: 1.6,
  /** To a breakfast that stood there before them they sit down after so many minutes. */
  // 19 seconds
  patience: 30,
} as const

/** A guest's machine for air of their own: see ownAir.ts. Times are in minutes after midnight. */
export const OWN_AIR = {
  comes: { from: 10 * 60 + 30, to: 13 * 60 },
  /** The generator burns so many times as much while it runs, */
  burns: 3,
  /** which it does until then. */
  until: 20 * 60,
  pays: 70,
  /** It stands so far from where one comes in, and from its guest, in tiles. */
  clear: 0.8,
} as const

/** The guests want somebody to stay in: see vote.ts. Times are in minutes after midnight. */
export const VOTE = {
  comes: { from: 9 * 60 + 30, to: 11 * 60 },
  /** Somebody is to be in until then. */
  until: 17 * 60,
  /** What each of them pays for that, by then. */
  pays: 20,
  /** Whoever has lost the link while all others are out has so many steps to come back. */
  // A minute, for as long as their place is kept
  bears: 1200,
} as const

/** Who is to be walked to the pumps: see walkAlong.ts. Times are in minutes after midnight. */
export const WALK_ALONG = {
  comes: { from: 10 * 60 + 30, to: 12 * 60 + 30 },
  /** Where they are to be collected, by the names of the parts of either map. */
  to: ["pumps", "petrol"] as readonly string[],
  /** They go alone if nobody has set out with them by then, */
  until: 17 * 60,
  /** and are back at the inn then. */
  back: 19 * 60,
  /** What they give for the company, and so many portions of water they drink without it. */
  ...{ pays: 60, drinks: 2 },
} as const

/** Who counts the others by night: see oneTooMany.ts. Times are in minutes after midnight. */
export const ONE_TOO_MANY = {
  comes: { from: 22 * 60 + 30, to: 23 * 60 + 15 },
  /** They knock at a door for so many steps, */
  // 5 seconds
  knocks: 100,
  /** or listen at it for so many if one counts along, and half as many if two do, */
  // 12 seconds
  quiet: 240,
  /** as near to them as this, in tiles. */
  near: 4,
  /** What they give for it. */
  pays: 40,
} as const
