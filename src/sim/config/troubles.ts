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
    /** The two who come home from the same party, singing: see twoSingers.ts. */
    twoSingers: {
      /** They go out up to so many minutes after it is time, once there are two who can, */
      within: 60,
      /** and are back in the street at one of these the next morning. */
      // Players get up at 6 AM, and early birds do soon after, but others only from 7 on
      back: { from: 6 * 60 + 10, to: 6 * 60 + 25 },
      /** How many minutes the second is behind the first. */
      // 6 seconds
      apart: 10,
    },
    /** The evening on which it freezes: see cold.ts. */
    cold: {
      /** It does for so many minutes. */
      // 3 minutes of play, until about when players may go to bed
      lasts: 5 * 60,
      /** For how many of those the snow comes up, and goes down again. */
      // 28 seconds
      snowFades: 45,
      /** The fire is low at the latest so many minutes after it begins, */
      firstLow: 20,
      /** and from then on burns for only so many once somebody has put wood on it. */
      // 47 seconds
      fireLasts: 75,
      /** Who sits in the lobby goes up again so long after it is low, */
      leaveAfter: 15,
      /** and each guest who is up in the inn minds it after so long, once a stay. */
      // 55 seconds
      mindsAfter: 90,
      /** While it is low, somebody rings for a towel every so many minutes, */
      // 19 seconds
      callEvery: 30,
      /** and the same one again after so many, */
      apart: 45,
      /** and every so many one of them shouts about it. While it is good, one says so. */
      shoutEvery: 25,
      praiseEvery: 40,
    },
    /** The bat in a guest's bedroom: see bat.ts. */
    bat: {
      /** It comes once somebody is in their room, if that is within so many minutes. */
      waits: 90,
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
