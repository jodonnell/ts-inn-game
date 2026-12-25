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
    /** Two guests who aren't speaking to each other: see notSpeaking.ts. */
    notSpeaking: {
      /** They fall out on so many days of a hundred, on none of which there is any of the above, */
      percent: 10,
      /** from one of these times on, in minutes after midnight, */
      begins: { from: 10 * 60, to: 13 * 60 },
      /** as soon as two can come down within so many minutes of it. */
      // In a small inn most may be out until the afternoon.
      waits: 7 * 60,
      /** For how many minutes it goes on at most, and for how many both must have time. */
      // 2 and a half minutes, and one and a quarter: a message takes about 20 seconds
      lasts: 4 * 60,
      atLeast: 2 * 60,
      /** How many more right messages than wrong ones have them make up, */
      closeAt: 3,
      /** and how many more wrong ones have them give up, below zero. */
      coldAt: -2,
      /** How many steps apart they call for a player. */
      // 12 seconds
      callEvery: 240,
      /** For how many minutes they stay in their seats after it. */
      // 6 seconds
      staysAfter: 10,
    },
  },
}
