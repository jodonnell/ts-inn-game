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
    /** The toilet that erupts. */
    geyser: {
      /** It does on so many days of a hundred, on none of which there is any of the above, */
      percent: 15,
      /** at one of these times, in minutes after midnight. */
      // So that it is over by 8 PM, before anybody goes to bed
      comes: { from: 9 * 60, to: 16 * 60 },
    },
  },
  /** The toilets that erupt one after the other: see geyser.ts. */
  geyser: {
    /** How many steps one person plunges a toilet that erupts, */
    // 7 seconds
    plungeSteps: 140,
    /** and one that only gurgles yet. */
    soothSteps: 60,
    /** How many steps after one has erupted the next does, */
    // 35 seconds: from the lobby to the far end of the hallway takes about 12
    spreadSteps: 700,
    /** and for how many of those it gurgles before. */
    gurgleSteps: 240,
    /** After how many steps it is over by itself. */
    // 2.5 minutes, or 4 hours of the game
    lastsSteps: 3000,
    /** After how many steps the first puddle of one is in the hallway, and then every so many, */
    // One person who mops keeps up with two or three of them
    firstPuddle: 100,
    puddleEvery: 160,
    /** up to so many of all of them. */
    mostPuddles: 30,
    /** How many steps it takes each of them to dry, one after another, once it is over. */
    driesEvery: 120,
    /** How many steps are between one shout of a guest about it and the next. */
    shoutEvery: 130,
    /** From how many puddles on, within so many tiles, guests mind them. */
    mindsFrom: 5,
    mindsTiles: 3.5,
  },
}
