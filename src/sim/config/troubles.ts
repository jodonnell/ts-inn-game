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
    /** The day on which it storms, and nobody goes out: see stormIn.ts. */
    stormIn: {
      /** It is so on so many days of a hundred, on none of which there is any of the above. */
      percent: 15,
      /** It begins at one of these times, in minutes after midnight, */
      // 6:30 to 7:30 AM, as players are up and most guests aren't
      begins: { from: 6 * 60 + 30, to: 7 * 60 + 30 },
      /** and is over at one of these. */
      // 6 to 7:30 PM, before players can go to bed
      ends: { from: 18 * 60, to: 19 * 60 + 30 },
    },
  },
  /** What a day is like on which nobody goes out: see stormIn.ts. */
  stormIn: {
    /** How many people without a room come in for shelter, */
    // Five or six, for the six seats of the lobby, which those who stay here want too
    shelter: { from: 5, to: 7 },
    /** between which times, in minutes after midnight, */
    comes: { from: 8 * 60 + 30, to: 12 * 60 },
    /** and at least so many minutes from one to the next. */
    apart: 20,
    /** From when on who stays here wants to get out of their room, as `restless` has it, */
    // After half an hour up there. On other days it takes them two.
    goFrom: 20_000,
    /** and for how many minutes they stay down in the lobby then. */
    lasts: { from: 90, to: 210 },
    /** How everybody in the lobby gets fed up: see fedUp.ts. */
    fedUp: {
      /** After how many minutes in a seat without a coffee they have had enough, */
      // Nearly two minutes: one who stands has in one
      after: 180,
      /** and how much faster that is for who has to stand. */
      standing: 2,
      /** For how many minutes they complain at the desk until they give up. */
      // 47 seconds, to come down from the furthest room
      lasts: 75,
      /** For how many minutes a coffee lasts that a player has brought. */
      coffeeLasts: 45,
    },
  },
}
