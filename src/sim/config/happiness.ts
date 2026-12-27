/* What guests think of their stay, and what they mind. */

export const HAPPINESS = {
  /**
   * From how many tiles a guest minds something lying on the floor, and once it has
   * been so near for how many steps: see minding.ts.
   */
  // 2 seconds
  minds: { tiles: 5, steps: 40 },
  /**
   * After how many steps each time guests look around for cobwebs and broken floorboards,
   * from how many tiles they mind them, and once they have seen some how many times: see
   * shabbiness.ts.
   */
  // 4 minutes of the game, 60 times: 4 hours in all
  shabby: { every: 50, tiles: 4, looks: 60 },
  /**
   * How many steps the door of a guest's room can stand open after the last player has
   * gone from it, before it counts as left open: see leftOpen.ts.
   */
  // 8 seconds: time to turn round and shut it, also over a slow connection
  leftOpenSteps: 160,
  /** What moves a guest's happiness, counted in stars: see stays.ts. */
  stars: {
    /** What they start from, and a room that was ready keeps. The rest is added. */
    ready: 4,
    couldChoose: 1,
    /** Below zero, as are the next. It counts once, however often they did. */
    complained: -2,
    longWait: -1,
    /** Somebody came into their room once they had settled in. */
    disturbed: -1,
    /** Noise of a player woke them. For each time, and instead of the above. */
    woken: -2,
    /** On top of either, for who had a hangover. It counts once. */
    hungover: -1,
    /** Somebody who came home singing woke them. It counts once. */
    heardSinging: -1,
    /** The same for a choir that rehearsed in the lobby: see choir.ts. */
    heardChoir: -1,
    /** The same for the loud washer that the inn has bought. */
    heardWasher: -1,
    /** And for the karaoke machine. */
    heardKaraoke: -1,
    /** The hiccups of another guest woke them: see hiccups.ts. It counts once. */
    heardHiccups: -1,
    /** A player scared their own away. */
    hiccupsCured: 1,
    /** An alarm clock near them went on ringing: see alarms.ts. It counts once. */
    heardAlarm: -1,
    /** Who they were married to had a room next door: see ostranders.ts. It counts once, */
    quarreled: -1,
    /** and so does it that they hadn't, */
    keptApart: 1,
    /** or, for others, that they were woken by it. */
    heardQuarrel: -1,
    /** The washer that walks woke them, as it banged at their door. It counts once. */
    washerBanged: -1,
    /** Somebody walked off while they were talking to them. */
    ignored: -1,
    /** Something lay on a floor where they were: see minding.ts. It counts once. */
    sawLitter: -1,
    /** They had cobwebs around them for hours: see shabbiness.ts. It counts once. */
    sawCobwebs: -1,
    /** The same for broken floorboards, on top of that. */
    sawBrokenFloor: -1,
    /** There was no water to drink on a day. It counts once. */
    thirsty: -1,
    /** Players left the door of their room open: see leftOpen.ts. It counts once. */
    doorLeftOpen: -1,
    /** They were sent to a room that somebody else has: see wrongHook.ts. It counts once. */
    wrongRoom: -1,
    /** Somebody who was came into theirs, and nobody has said sorry. */
    strangerCameIn: -2,
    /** They found somebody in their bed who walks in their sleep. It counts once. */
    foundInBed: -1,
    /** A mouse in their room, once for each time in `panic` that it was there. */
    mouse: -1,
    /** It was out again in no time. */
    mouseGoneAtOnce: 1,
    /** They saw one about in the inn, other than that in their room. It counts once. */
    sawMouse: -1,
    /** They saw a raccoon about. It counts once. */
    sawRaccoon: -1,
    /** Percy Vale has his mouse back, or never will: see trevor.ts. */
    trevorHome: 1,
    trevorGone: -3,
    /** A bat in their room, once for each time in `bat.fear`, and out again at once. */
    bat: -1,
    batOutAtOnce: 1,
    /** They walked into foam out of the washer. It counts once. */
    inFoam: -1,
    /** The roof has leaked onto their bed. It counts once. */
    wetBed: -1,
    /** The goose has bitten them. */
    gooseBit: -1,
    /** They have slipped on an egg: see slipping.ts. It counts once. */
    slipped: -1,
    /** A bee has stung them. It counts once. */
    stung: -1,
    /** The bell of the desk rang on and on: once for each time in `stuckBell`. */
    heardBell: -1,
    /** A dog barked for long near them, and theirs was taken for a walk. Once each. */
    heardDog: -1,
    dogWalked: 1,
    /** They smelled the skunk, on a player or in the lobby. It counts once. */
    smelledSkunk: -1,
    /** They walked into another room, as theirs had no number: see astray.ts. It counts once. */
    lostWay: -1,
    /** Somebody who was lost walked in on them. It counts once. */
    strangerIn: -1,
    /** They were locked in their bathroom for long, or not: see lockedIn.ts. */
    stuckLong: -1,
    letOutSoon: 1,
    /** The water of a geyser stood at their door, or at their feet. It counts once. */
    wetSlippers: -1,
    /** The hot water ran out on them in the shower: see hotWater.ts. */
    coldShower: -1,
    /** Smoke drove them out to the street: see smokedOut.ts. It counts once. */
    smokedOut: -1,
    /** The lights went out in the middle of their séance: see seance.ts. */
    sawGhost: -1,
    /** Their séance went well, or they have seen what haunted them. */
    goodSeance: 1,
    /** A snowball has hit them, in the inn. It counts once. */
    snowed: -1,
    /** A player brought back the toddler they look after, or nobody did. */
    toddlerBack: 1,
    toddlerLate: -1,
    /** A player took them for a thief. It counts once. */
    accused: -1,
    /** What they asked for came late, or not at all. It counts once. */
    lateWish: -1,
    /** The room next door got a coffee, and nobody took their call. It counts once. */
    leftOut: -1,
    /** They froze while the fire was low: see cold.ts. It counts once. */
    wasCold: -1,
    /** They came for a coffee, and there was none. It counts once. */
    noCoffee: -1,
    /** Nobody found them before their taxi left: see vanished.ts. */
    missedTaxi: -1,
    /** Or it had broken down: see stories/dot.ts. */
    noTaxi: -1,
    /** They had reserved a room, and got another: see reservation.ts. */
    notReserved: -2,
    /** They were up and about an hour early, and nobody told them: see clocksBack.ts. */
    hourEarly: -1,
    /** They complained of a storm that kept them indoors, and nobody listened. Once. */
    coopedUp: -1,
    /** Their room was made up while they were out, or their bed wasn't. Once each. */
    madeUp: 1,
    notMadeUp: -1,
    /** Their luggage was brought soon, or very late or not at all: see awaiting.ts. */
    luggageSoon: 1,
    luggageLate: -1,
    /** Nobody brought it down as they left, so they had to. */
    carriedLuggage: -1,
    /** On top of all else that bothered them, for who pays for a better bed. Once. */
    expectedMore: -1,
    /** Their breakfast was hot and in time, */
    goodBreakfast: 1,
    /** or the worst of it was one of these, or it never came. Once each. */
    burntBreakfast: -1,
    lateBreakfast: -1,
    coldBreakfast: -1,
    noBreakfast: -1,
    /** They wouldn't leave, and went for what they love: see wontLeave.ts. */
    coaxed: 1,
    /** Or because their sheets and towels were carried off. */
    carriedOut: -2,
    /** They waited for hours in a lobby with nothing wrong: see earlyGuest.ts. */
    likedLobby: 1,
    /** They had to sit in at the desk for a room that they booked: see sitIn.ts. */
    satIn: -1,
    /** They made up with somebody through players, or never did: see notSpeaking.ts. */
    madePeace: 1,
    stillNotSpeaking: -1,
    /** There was a surprise party around them, or their own was ruined. */
    goodParty: 1,
    partySpoiled: -1,
    /** Their ring was got out of the drain, or is gone for good: see ring.ts. */
    ringBack: 1,
    ringLost: -1,
    /** Their bed broke, and there was another soon, or none all night. */
    newBedSoon: 1,
    noNewBed: -2,
    /** They had all back that they gave away, or not all of it: see priscilla.ts. */
    keepsakesBack: 1,
    keepsakesLost: -1,
    /** However it went, it is never worth less or more than these. */
    least: 1,
    most: 5,
  },
  /**
   * How many small things, which cost a star by themselves, cost no more than one star
   * together. All that costs more counts in full.
   */
  // So an inn that is shabby, but well run, gets three stars
  smallThings: { perStar: 2 },
  /** From what happiness on a guest is happy, and up to what they are unhappy. */
  // Simply a room that was ready makes them happy.
  feelings: { happyFrom: 4, unhappyTo: 2 },
}
