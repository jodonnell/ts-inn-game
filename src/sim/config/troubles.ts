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
    /** The chimney that is blocked, for smoke to fill the lobby. */
    smoke: {
      /** It is on so many days of a hundred, on which nothing else goes wrong, */
      percent: 15,
      /** from one of these times on, in minutes after midnight. */
      // While many are still in bed, for them to stand in the street in their pajamas
      comes: { from: 7 * 60, to: 8 * 60 + 30 },
    },
  },
  /** The smoke in the lobby while the chimney is blocked: see smoke.ts. */
  smoke: {
    /** For how many minutes it is, if nobody clears it. */
    // A minute and a half. The fire burns for longer than that.
    lasts: 150,
    /** How many steps one person takes to put the fire out, and then to clear the flue. */
    ...{ douses: 50, clears: 140 },
    /** How thick it gets at most. */
    most: 1200,
    /** By how much it does in a step while the fire burns, but for what settles. */
    rises: 2,
    /** By how much it gets less: by itself, */
    settles: 1,
    /** besides that by an open front door, */
    airs: 3,
    /** and up a chimney that is clear again, in place of what settles. */
    draws: 3,
    /** How thick it is as guests go out to the street for it, and come back in. */
    // They do after 45 seconds, if nobody does anything.
    ...{ drivesOut: 900, letsIn: 300 },
    /** In how many steps one of them shouts something out there. */
    shoutEvery: 120,
    /** After how many seconds a player says where it comes from. */
    said: 3,
  },
}
