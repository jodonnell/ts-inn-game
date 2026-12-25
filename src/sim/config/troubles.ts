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
    /** The guest who comes in hours before there is a room for them: see earlyGuest.ts. */
    early: {
      /** They do on so many days of a hundred, on which none of the above goes wrong, */
      percent: 12,
      /** at this time, in minutes after midnight. */
      comes: 7 * 60 + 30,
    },
  },
  /** How somebody who came far too early waits for a room. */
  earlyGuest: {
    /** For how many steps nobody answers them at the desk before they go and sit down. */
    // 7.5 seconds
    standsSteps: 150,
    /** For how many minutes they wait in all before they have had enough of sitting. */
    // 112 seconds
    stays: 3 * 60,
    /** How many minutes there are from one look round to the next, */
    // 9 seconds
    looksEvery: 15,
    /** and for how many after they have spoken of something they don't mind it yet. */
    // 37 seconds, to do something about it
    grace: 60,
    /** From how many tiles they see broken floorboards. */
    boardTiles: 4,
  },
}
