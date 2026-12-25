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
    /** The guest who takes things of the inn to their room: see thief.ts. */
    thief: {
      /** It is one on so many days of a hundred, on none of which it rains or a mouse comes, */
      percent: 10,
      /** from one of these times on, in minutes after midnight. */
      comes: { from: 9 * 60, to: 13 * 60 },
      /** They go for one between these times, in minutes after midnight, */
      hours: { from: 8 * 60, to: 22 * 60 },
      /** again after one of so many minutes, */
      // 19 to 38 seconds
      every: { from: 30, to: 60 },
      /** and not if they are to go out within so many. */
      lasts: 60,
      /** They want no more than so many of each. */
      most: { towel: 3, mug: 2, sheets: 1 },
      /** What it costs to buy another of what they leave with. */
      // $41 at most: nearly a night in a room
      price: { towel: 6, mug: 4, sheets: 15 },
    },
  },
}
