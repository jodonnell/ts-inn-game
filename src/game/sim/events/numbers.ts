/* The numbers of what a day at the inn may bring in a game with a town: see list.ts. */

export const EVENTS = {
  /** Something comes on so many days of a hundred, but never on the first of a game, */
  ...{ some: 50, fromDay: 1 },
  /** and none of those that were the last so many. */
  apart: 5,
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
  /** They face the wall so many tiles away from a door. */
  clear: 1.6,
  /** They look like one of so many. */
  looks: 8,
  gifts: ["littleFuel", "coffee", "flour"],
} as const
