/* What goes wrong on later days, by chance: see troubles.ts. */

export const TROUBLES = {
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    // Sunday. On Saturday the children leave, two rooms close and everybody checks out.
    fromDay: 2,
    /** The rain, which is weaker than the storm of the first day: see weather.ts. */
    rain: {
      /** On so many days of a hundred it rains, */
      percent: 35,
      /** from one of these times on, in minutes after midnight, */
      // 10 AM to 2 PM. Most who come in do so from 10:30 AM to 6:30 PM.
      begins: { from: 10 * 60, to: 14 * 60 },
      /** and for so many minutes. */
      lasts: { from: 4 * 60, to: 8 * 60 },
      /** For how many of those it comes up, and goes down again. */
      // 28 seconds
      fades: 45,
      /** How strong it is in between, of the 1 that the storm is. */
      strength: 0.6,
    },
    /** The power that fails in it. It is back as somebody has seen to the fuse box. */
    powerCut: {
      /** It does on so many rainy days of a hundred, */
      percent: 40,
      /** so many minutes after it has begun to rain. */
      // Once it rains as hard as it will, and an hour at least before that is over
      after: { from: 60, to: 180 },
    },
    /** The mouse that comes in by the front door. */
    mouse: {
      /** It does on so many days of a hundred, on none of which it rains, */
      percent: 20,
      /** at one of these times, in minutes after midnight. */
      // While guests are up, to see it
      comes: { from: 9 * 60, to: 18 * 60 },
    },
    /** The two who have booked the same room: see doubleBooked.ts. */
    doubleBooked: {
      /** They come on so many days of a hundred, on none of which anything else goes wrong, */
      percent: 12,
      /** at one of these times, in minutes after midnight, */
      // Most who check out have by then, and most who are new come later.
      comes: { from: 10 * 60, to: 13 * 60 },
      /** or as soon after it as a room is free, but not from this time on. */
      latest: 16 * 60,
      /** So long they wait for somebody to decide, in minutes, before both sit in. */
      // 75 seconds. To hear both out takes about 30.
      decideMinutes: 120,
      /** For how many steps one who sits in is quiet between two shouts. */
      // 3 seconds
      breathSteps: 60,
      /** How many times as fast others who wait there lose patience meanwhile. */
      wears: 2,
      /** Until when one sits in at the desk who wasn't given it. */
      sitsUntil: 19 * 60,
    },
  },
}
