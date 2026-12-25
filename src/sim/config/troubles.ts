/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  /** The numbers of the guest rooms, once they have fallen off the doors: see numbers.ts. */
  numbers: {
    /** How big one is on a floor. */
    size: { width: 1600, height: 1600 },
    /** How often a spot to lie at is drawn for each before it is one before its door. */
    tries: 40,
    /** For how many steps a guest looks round in a room that isn't theirs: see astray.ts. */
    looksSteps: 60,
  },
  troubles: {
    /** None on a day before this one, counted from the first, which is 0. */
    fromDay: 1,
    /** And on that day none before this time, in minutes after midnight. */
    // On Saturday morning the children leave, two rooms close and everybody checks out.
    fromTime: 12 * 60,
    /** On so many days of a hundred something goes wrong. */
    some: 100,
    /** And on so many of those days a second thing does, if there is one that fits. */
    two: 100,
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
    /** The room that somebody has reserved: see reservation.ts. */
    reservation: {
      /** At this time somebody else offers more for it, in minutes after midnight, */
      bidsAt: 14 * 60,
      /** and at this one whoever has reserved it comes, */
      comesAt: 17 * 60,
      /** for so many nights. Who offers more wants the one, */
      nights: 3,
      /** and pays so much of the price for it, in percent. */
      // Less than those nights bring in, if whoever has reserved them can't be put elsewhere
      bidsPercent: 200,
    },
    /** The two who have booked the same room: see doubleBooked.ts. */
    doubleBooked: {
      /** They come once a room is free, but not from this time on, in minutes after midnight. */
      latest: 16 * 60,
      /** So long they wait for somebody to decide, in minutes, before both sit in. */
      // 75 seconds. To hear both out takes about 30.
      decideMinutes: 120,
      /** For how many steps one who sits in is quiet between two shouts. */
      // 3 seconds
      breathSteps: 60,
      /** How many times as fast others who wait there lose patience meanwhile. */
      wears: 2,
      /** Until when one sits in at the desk who wasn't given it. */
      sitsUntil: 19 * 60,
    },
    /** The guest who is locked in: see `lockedIn` below. */
    lockedIn: {
      /** It happens as soon as it can to anybody, but before this, in minutes after midnight. */
      // So that they are out by 9 PM
      atLatest: 17 * 60,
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
  /** A guest who is locked in their bathroom: see lockedIn.ts. */
  lockedIn: {
    /** After so many minutes the door gives way by itself. */
    // Two and a half minutes
    givesWayAfter: 240,
    /** How big each of the old keys is on a floor: see oldKeys.ts. */
    keySize: { width: 3200, height: 1600 },
    /** For how many steps one that doesn't fit is stuck in the lock. */
    // 4 seconds
    stuckSteps: 80,
    /**
     * How they shout: from so many minutes on, with so many steps from the end of one
     * line to the next. It gets worse.
     */
    // 8 seconds apart, then 5 seconds from the 38th on, and then 3 from the 75th on
    moods: {
      calm: { from: 0, every: 160 },
      cross: { from: 60, every: 100 },
      wild: { from: 120, every: 60 },
    },
    /** Within how many minutes they are to be out for them to be pleased, */
    // 47 seconds
    soonWithin: 75,
    /** and after how many it costs them some happiness. */
    // 94 seconds
    costsAfter: 150,
  },
  wrongHook: {
    /**
     * For how many minutes who was walked in on stays up and is upset, for a player to
     * say sorry in.
     */
    // 75 seconds: from the desk to any room and back
    staysUpMinutes: 120,
  },
}
