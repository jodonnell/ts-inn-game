/* The numbers of what a day at the inn may bring in a game with a town: see list.ts. */

export const EVENTS = {
  /** Something comes on so many days of a hundred, but never on the first of a game, */
  ...{ some: 50, fromDay: 1 },
  /** and none of those that were the last so many. */
  apart: 5,
} as const
