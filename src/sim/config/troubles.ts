/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    // Sunday. On Saturday the children leave, two rooms close and everybody checks out.
    fromDay: 2,
    /**
     * On so many days of a hundred something goes wrong, from the first of them on. With
     * each day after it that `rises`, up to the `most` it can be.
     */
    some: { first: 55, rises: 5, most: 90 },
    /** And on so many of those days a second thing does, if there is one that fits. */
    two: { first: 30, rises: 5, most: 60 },
    /** Two guests who aren't speaking to each other: see notSpeaking.ts. */
    notSpeaking: {
      /** They fall out as soon as two can come down within so many minutes of when it begins. */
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
    /** The bus whose riders all need a toilet: see bus.ts. */
    bus: {
      /** It stops for so many minutes. Then all go back to it, */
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
    /** The friends who come to surprise a guest: see `surpriseParty` below. */
    party: {
      /** They do as soon as a guest can be surprised, or not at all after so many minutes. */
      waits: 180,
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
