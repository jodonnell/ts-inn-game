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
    /** Somebody who asks to hold their wedding in the lobby: see wedding.ts. */
    wedding: {
      /** They do on so many days of a hundred, on none of which it rains or a mouse comes, */
      percent: 12,
      /** at one of these times, in minutes after midnight. */
      asks: { from: 9 * 60, to: 10 * 60 + 30 },
    },
  },
  /** The wedding itself. */
  wedding: {
    /** What is paid for it up front, and given back if it comes to nothing. */
    fee: 90,
    /** When it begins, in minutes after midnight. */
    hour: 15 * 60,
    /** How many come besides the two and who marries them. Each needs a seat. */
    guests: 3,
    /** For so many minutes before it no guest of the inn comes down to sit there. */
    keepsFree: 150,
    /** So many minutes before it they come in, one so many seconds after another, */
    // 37 seconds, to seat them and see to what they find wrong
    arrives: 60,
    apart: 0.8,
    /** and leave so many patches of mud. */
    mud: 3,
    /** Every so many seconds they say what is missing. */
    saysEvery: 5,
    /** So many minutes into it the ring falls down and rolls off, */
    // 7 seconds
    ringFalls: 12,
    /** and so many minutes into it they give up on it. */
    // 37 seconds, of which 30 to find it and bring it back
    ruinedAfter: 60,
    /** What they leave on top of the fee, if it is back by then. */
    tip: 45,
    /** How fast they all walk, in tiles a second. */
    pace: 3,
  },
}
