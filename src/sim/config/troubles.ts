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
    /** The bus whose riders all need a toilet: see bus.ts. */
    bus: {
      /** It stops on so many days of a hundred, on none of which anything else goes wrong, */
      percent: 12,
      /** at one of these times, in minutes after midnight, */
      // While most guests are out, and long before bedtime
      comes: { from: 11 * 60, to: 14 * 60 },
      /** for so many minutes. Then all go back to it, */
      // Two minutes and a half of play
      stops: 240,
      /** and it is gone after so many more at the latest. */
      boards: 90,
      /** So many get off, */
      riders: 6,
      /** one so many steps after the other, */
      gapSteps: 16,
      /** and walk so far in a step, as they are in a hurry. */
      // 112 px a second
      speed: 560,
      /** How far they stand from each other in line. */
      // Three quarters of a tile
      apart: 2400,
      /** So many minutes they wait before they stray into any room. */
      // A bit more than a minute
      patience: 110,
      /** Every so many steps the first in line asks for an open door. */
      asksEvery: 200,
      /** How many steps they are in the bathroom, */
      insideSteps: 100,
      /** and of how many of a hundred the toilet is blocked after that. */
      blocksPercent: 40,
    },
  },
}
