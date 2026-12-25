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
    /** The friends who come to surprise a guest: see `surpriseParty` below. */
    party: {
      /** They do on so many days of a hundred, on none of which there is any of that, */
      percent: 20,
      /** from one of these times on, in minutes after midnight, */
      comes: { from: 14 * 60, to: 16 * 60 },
      /** as soon as a guest can be surprised, or not at all after so many minutes. */
      waits: 180,
    },
  },
  /** The friends of a guest who come in to surprise them: see surpriseParty.ts. */
  surpriseParty: {
    /** So many, */
    friends: 3,
    /** who walk so far in a step, in place of `guestSpeed`. */
    speed: 520,
    /** The guest sets off so many steps after they have. */
    // 40 seconds, of which the friends take a few to come in
    prepSteps: 800,
    /** If they aren't there by so many steps after that, the friends give up. */
    // 2 minutes and a half
    latestSteps: 3000,
    /** In the light the first gets up again after so many steps, and each other so much later. */
    // 14 seconds: there is time to run to the fuse box
    giggles: { from: 280, apart: 50 },
    /** Somebody who stalls the guest holds them up for so many steps, so often at most. */
    // 6 seconds
    stalls: { steps: 120, most: 3 },
    /** Every so many steps one of the friends says what is still missing. */
    nagEvery: 160,
    /** Once it is over, they stay for so many steps. */
    // 15 seconds
    lasts: 300,
    /** What they give if it has worked. */
    tip: 30,
  },
}
