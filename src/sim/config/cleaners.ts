/* Those who clean a wing each, whom the inn can hire by the day. */

export const CLEANERS = {
  /** By their ids. Which wing is whose is in rooms.ts, and what they do in cleaners.ts. */
  cleaners: {
    ramona: {
      /** What she is paid for each day */
      perDay: 40,
      /** When she comes in, and when she goes, in minutes after midnight */
      comes: 9 * 60,
      goes: 17 * 60,
      /** How many minutes before that she begins no other room any more */
      windsDown: 45,
      /** How far she walks in a step */
      // Half as fast again as Sally, and slower than a player
      speed: 450,
      /** How many times as long as a player she takes to make a bed or mop up mud */
      slowness: 1.5,
      /** How many steps anything else takes her that others do with a tap */
      tapSteps: 12,
    },
  },
}
