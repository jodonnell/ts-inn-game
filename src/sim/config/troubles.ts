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
    /** Kevin Strand, who sells alarm clocks: see alarms.ts. */
    alarms: {
      /** The first who comes in is him on so many days of a hundred, with neither of those. */
      percent: 15,
      /**
       * When his eleven clocks go off, in minutes after the midnight before he came, one
       * after another. So those of the next morning are after that of the night. The last is that
       * of the clock that he leaves behind.
       */
      // While players can be up: until midnight, and from 6 AM
      hours: [
        { from: 17 * 60, to: 17 * 60 + 40 },
        { from: 19 * 60, to: 19 * 60 + 40 },
        { from: 20 * 60 + 15, to: 20 * 60 + 45 },
        { from: 21 * 60 + 15, to: 21 * 60 + 45 },
        { from: 22 * 60 + 10, to: 22 * 60 + 30 },
        { from: 22 * 60 + 35, to: 22 * 60 + 55 },
        { from: 30 * 60 + 15, to: 30 * 60 + 30 },
        { from: 30 * 60 + 45, to: 31 * 60 },
        { from: 31 * 60 + 5, to: 31 * 60 + 15 },
        { from: 31 * 60 + 30, to: 31 * 60 + 45 },
        { from: 36 * 60, to: 37 * 60 },
      ],
      /** How many of them stand in his room. */
      inRoom: 4,
      /** How wide and deep each is. */
      size: 1600,
      /** For how many minutes one rings if nobody silences it, */
      // 35 seconds
      ringsFor: 56,
      /** and after how many it wakes who sleeps within so many tiles. */
      // 15 seconds, in which players walk the whole hallway
      wakesAfter: 24,
      wakesWithin: 12,
      /** How far they are heard by players: see `heardFar` in hearing.ts. */
      heard: { allTiles: 4, noneTiles: 45, throughDoor: 0.6 },
    },
  },
}
