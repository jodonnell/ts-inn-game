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
    /** The coffee that guests envy each other: see envy.ts. */
    envy: {
      /** They do on so many days of a hundred, on which nothing else goes wrong, */
      percent: 15,
      /** from one of these times on, in minutes after midnight. */
      // 2 to 5 PM. Most are out before that.
      comes: { from: 14 * 60, to: 17 * 60 },
      /**
       * One rings for the first as soon as somebody next door is up to smell it, but not
       * after this.
       */
      until: 19 * 60,
      /** A coffee is smelled as far as this from door to door, in tiles, */
      // As far as the second door on the same side of the hallway
      smellTiles: 18,
      /** and so many minutes later who smells it rings, */
      // 3 to 28 seconds: time to put down what one had for the last one
      rings: { from: 5, to: 45 },
      /** until so many have in a row. */
      inRow: 3,
    },
  },
}
