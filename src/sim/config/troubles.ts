/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
  /** How much room each of the good things takes up on a floor: see goods.ts. */
  goodSize: { width: 1400, height: 1200 },
  /** The numbers of the guest rooms, once they have fallen off the doors: see numbers.ts. */
  numbers: {
    /** How big one is on a floor. */
    size: { width: 1600, height: 1600 },
    /** How often a spot to lie at is drawn for each before it is one before its door. */
    tries: 40,
    /** For how many steps a guest looks round in a room that isn't theirs: see astray.ts. */
    looksSteps: 60,
  },
  /** The roof that leaks in the rain of some of them, and the buckets: see leaks.ts. */
  leaks: {
    /** Over how many beds, and in how many places in the hallway and the lobby it does, */
    over: { beds: 2, hallway: 2, lobby: 1 },
    /** how many tiles apart at least those of a kind are, */
    apartTiles: 6,
    /** and how many minutes after the one before each of them begins. */
    // 9 seconds
    every: 15,
    /** How many steps it drips before there is a puddle, or the bed is soaked, */
    // 10 seconds
    spillSteps: 200,
    /** and how many puddles there can be around one leak. */
    mostPuddles: 5,
    /** How many buckets there are. Fewer than leaks. */
    buckets: 3,
    /** For how many steps one catches what drips before it is full, */
    // 45 seconds
    holds: 900,
    /** and how wide and deep it is. */
    bucketSize: { width: 1800, height: 1600 },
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
    /** The goose that comes back, if the front door is left open: see gooseReturns.ts. */
    goose: {
      /** It comes in once the front door has stood open for so many minutes. */
      // 38 seconds
      comesAfter: 60,
      /** Meanwhile it honks every so many minutes, */
      // 7.5 seconds
      honksEvery: 12,
      /** and after so many a player says what to do about it. */
      // 16 seconds, which leaves 22 to get there
      warnsAfter: 25,
      /** It leaves by itself so many minutes after it has come in, or in the evening. */
      // 2 minutes
      stays: 3 * 60,
    },
    /** The mouse that comes at night to a guest with rubbish: see rubbishMouse.ts. */
    rubbishMouse: {
      /**
       * It comes at one of these times, in minutes after the midnight that the day began
       * with.
       */
      // 2 to 3:30 AM of the night after it, once everybody sleeps
      comes: { from: 26 * 60, to: 27 * 60 + 30 },
      /**
       * In the evening before, that guest hears it rustle: from this time on, in minutes
       * after midnight, and every so many minutes.
       */
      // Every 28 seconds
      rustles: { from: 19 * 60, every: 45 },
      /**
       * In the morning its guest bursts out as a player passes, from one of these times
       * on, and at the other by themselves, in minutes after midnight.
       */
      bursts: { from: 6 * 60 + 30, by: 8 * 60 + 30 },
    },
    /** The coffee that guests envy each other: see envy.ts. */
    envy: {
      /**
       * One rings for the first as soon as somebody next door is up to smell it, but not
       * after this.
       */
      until: 19 * 60,
      /** A coffee is smelled as far as this from door to door, in tiles, */
      // As far as the second door on the same side of the hallway
      smellTiles: 18,
      /** and so many minutes later who smells it rings, */
      // 3 to 28 seconds: time to put down what one had for the last one
      rings: { from: 5, to: 45 },
      /** until so many have in a row. */
      inRow: 3,
    },
    /** The guest who gets the hiccups in the evening: see hiccups.ts. */
    hiccups: {
      /** They wait for up to so many minutes until anybody is up to have them. */
      waits: 90,
      /** For how many minutes they have them, if nobody helps. */
      // 94 seconds
      lasts: 150,
      /** How often they hiccup, in minutes. */
      // Every 5 seconds
      every: 8,
      /** How likely each hiccup is to wake each guest who sleeps, in percent. */
      // More than half of them, if nobody helps
      wakes: 5,
      /** For how many minutes a glass of water keeps them quiet. */
      // 20 seconds
      water: 32,
      /** For how many they look all around them, once they have seen somebody creep up. */
      // 15 seconds
      wary: 24,
      /** For how many they know that somebody is there, once they have seen them. */
      // 5 seconds
      remembers: 8,
      /** From how many tiles away they see who is in front of them, */
      seesTiles: 7,
      /** and hear who runs. */
      hearsTiles: 5,
      /** For how many minutes they sit there after it is over. */
      sitsOn: 10,
    },
    /** Kevin Strand, who sells alarm clocks: see alarms.ts. */
    alarms: {
      /**
       * When his eleven clocks go off, in minutes after the midnight before he came, one
       * after another. So those of the next morning are after that of the night. The last is that
       * of the clock that he leaves behind.
       */
      // While players can be up: until midnight, and from 6 AM
      hours: [
        { from: 17 * 60, to: 17 * 60 + 40 },
        { from: 19 * 60, to: 19 * 60 + 40 },
        { from: 20 * 60 + 15, to: 20 * 60 + 45 },
        { from: 21 * 60 + 15, to: 21 * 60 + 45 },
        { from: 22 * 60 + 10, to: 22 * 60 + 30 },
        { from: 22 * 60 + 35, to: 22 * 60 + 55 },
        { from: 30 * 60 + 15, to: 30 * 60 + 30 },
        { from: 30 * 60 + 45, to: 31 * 60 },
        { from: 31 * 60 + 5, to: 31 * 60 + 15 },
        { from: 31 * 60 + 30, to: 31 * 60 + 45 },
        { from: 36 * 60, to: 37 * 60 },
      ],
      /** How many of them stand in his room. */
      inRoom: 4,
      /** How wide and deep each is. */
      size: 1600,
      /** For how many minutes one rings if nobody silences it, */
      // 35 seconds
      ringsFor: 56,
      /** and after how many it wakes who sleeps within so many tiles. */
      // 15 seconds, in which players walk the whole hallway
      wakesAfter: 24,
      wakesWithin: 12,
      /** How far they are heard by players: see `heardFar` in hearing.ts. */
      heard: { allTiles: 4, noneTiles: 45, throughDoor: 0.6 },
    },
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
    /** The train that all who leave on a day take: see train.ts. */
    train: {
      /** There is one on a day on which at least so many leave. */
      atLeast: 2,
      /** By when all of them are in line at the desk, in minutes after midnight, */
      linesUp: 8 * 60 + 50,
      /** each so many minutes before it, less what doors and others on the way take, */
      early: { from: 5, to: 10 },
      /** and until when they wait. */
      // 25 minutes are 16 seconds
      leaves: 9 * 60 + 15,
      /** How far they run in a step, in place of `guestSpeed`. */
      speed: 700,
    },
    /** The clocks, which have gone back in the night: see clocksBack.ts. */
    clocks: {
      /** They have by so many minutes, by which half of the guests are early for all they do. */
      minutes: 60,
      /** By then all have noticed by themselves, in minutes after midnight. */
      foundOutAt: 10 * 60,
      /** How many steps there are from one thing they wonder about it to the next. */
      // 8 seconds
      claimsEvery: 160,
    },
    /** The séance that guests hold in the lobby: see seance.ts. */
    seance: {
      /** For so many minutes they still begin if there were too few of them at first. */
      tries: 60,
      /** So many sit in the circle, */
      least: 2,
      most: 4,
      /** for so many minutes from when they come down. */
      // 94 seconds
      lasts: 150,
      /** The fuses, which work loose meanwhile, in steps. */
      fuses: {
        /** The first time so long after they come down, */
        first: 500,
        /** and then so long after somebody has pushed them back in, */
        every: { from: 240, to: 400 },
        /** which has to be done within so many, or the power fails. */
        // 23 seconds: it takes 19 to walk there from the lobby
        within: 460,
        /** That takes so much work. */
        workSteps: 40,
      },
      /** How large the teeth are that make the noises, to pick up: see teeth.ts. */
      teethTiles: 0.4,
      /** One of them says something every so many steps. */
      talks: 130,
      /** For how many minutes they sit there still, frightened, or once it went well. */
      staysAfter: { fright: 60, well: 15 },
      /** The power is back by itself after so many minutes, before the day ends. */
      darkFor: 45,
    },
  },
  /** The guest who won't leave: see wontLeave.ts. */
  wontLeave: {
    /** When they give in by themselves, in minutes after midnight. */
    until: 18 * 60,
    /** Every so many minutes they shout that they stay. */
    // 38 seconds
    shoutsEvery: 60,
    /** What they are paid to go, off their bill. Players say it: see src/ui/words. */
    // Half of what a night in most rooms costs
    pays: 25,
  },
  /** The guest who can't be found as their taxi comes: see vanished.ts. */
  vanished: {
    /** They vanish up to so many minutes later, if nobody can unseen at first. */
    atLatest: 60,
    /** The taxi waits for so many minutes. */
    // 77 seconds: to the far end of the hallway and back, with a look into most rooms
    waits: 120,
    /** Who misses it stays for so many more. */
    staysOn: 60,
    /** They mumble in their sleep every so many steps. */
    // 6 seconds
    mumblesEvery: 120,
  },
  /** The plumber whom nobody has called: see plumber.ts. */
  plumber: {
    /** He is a real one so many times of a hundred. */
    realPercent: 25,
    /** Let to work, or left to himself, he goes to so many toilets, */
    toilets: 3,
    /** and works on each for so many steps. */
    // 9 seconds
    workSteps: 180,
    /** For how many days no toilet is blocked by itself after a real one, with his own. */
    soundFor: 7,
  },
  /** The valuer whom the bank sends: see valuer.ts. */
  valuer: {
    /** How far he walks in a step, in place of `guestSpeed`. */
    speed: 340,
    /** For how many steps he gets his list ready, once he has said what he is there for. */
    // 30 seconds
    waitSteps: 600,
    /** For how many he looks at each place, from so many tiles away. */
    // 5 seconds
    stopSteps: 100,
    nearTiles: 1.2,
    /** From how many tiles away he sees a good thing in the same room. */
    seesTiles: 3,
    /** For how many steps he comes along with who shows him round. */
    // 20 seconds
    shownSteps: 400,
    /** After how many minutes he has no more time, and by when he is gone in any case. */
    stays: 4 * 60,
    goneAfter: 6 * 60,
    /** How much each thing on his list adds to the mortgage of that day. */
    perGood: 10,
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
  /** What a day is like on which nobody goes out: see stormIn.ts. */
  stormIn: {
    /** It is over at one of these times, in minutes after midnight. */
    // 6 to 7:30 PM, before players can go to bed
    ends: { from: 18 * 60, to: 19 * 60 + 30 },
    /** For how many minutes it comes up, and goes down again. */
    // 28 seconds
    fades: 45,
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
  /** The smoke in the lobby while the chimney is blocked: see smoke.ts. */
  smoke: {
    /** For how many minutes it is, if nobody clears it. */
    // A minute and a half. The fire burns for longer than that.
    lasts: 150,
    /** How many steps one person takes to put the fire out, and then to clear the flue. */
    ...{ douses: 50, clears: 140 },
    /** How thick it gets at most. */
    most: 1200,
    /** By how much it does in a step while the fire burns, but for what settles. */
    rises: 2,
    /** By how much it gets less: by itself, */
    settles: 1,
    /** besides that by an open front door, */
    airs: 3,
    /** and up a chimney that is clear again, in place of what settles. */
    draws: 3,
    /** How thick it is as guests go out to the street for it, and come back in. */
    // They do after 45 seconds, if nobody does anything.
    ...{ drivesOut: 900, letsIn: 300 },
    /** In how many steps one of them shouts something out there. */
    shoutEvery: 120,
    /** After how many seconds a player says where it comes from. */
    said: 3,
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
  /** The evening on which the hot water runs short: see hotWater.ts. */
  hotWater: {
    /** For how many minutes it does. */
    // Nearly 2 minutes
    lasts: 180,
    /** So many can shower at once without it turning cold, */
    atOnce: 2,
    /** each for so many minutes. */
    // 28 seconds
    showers: 45,
    /** Who asks goes without an answer after so many, or after being told to wait, */
    // 28 seconds
    patience: 45,
    /** and asks out loud after so many each time. */
    asksEvery: 10,
    /** Nobody comes out to ask any more so many minutes before it is over. */
    lastCall: 60,
    /** Whom it has turned cold on stand there complaining for so many. */
    // 10 seconds
    gripes: 16,
  },
  /** How somebody gets about who walks in their sleep: see sleepwalking.ts. */
  sleepwalk: {
    /** How far they walk in a step, in place of `guestSpeed`. */
    // 60 px a second, half of what a player walks
    speed: 300,
    /** From how near they follow a player, and how near they keep to them, in tiles. */
    followTiles: 3,
    besideTiles: 1,
    /** From how near they find their own door, if it is open and somebody is beside them. */
    homeTiles: 2.5,
    /** From how near it wakes them if a player runs, or shuts a door. */
    hearTiles: 4,
    /** How many steps it takes them to open a door that is shut, */
    // 10 seconds: a player gets there from their bed in about 20 after they got up
    trySteps: 200,
    /** how many they lie in a bed until they are found there, */
    // 3 seconds
    lieSteps: 60,
    /** and how many they look around for once they are awake. */
    wakeSteps: 50,
    /** How many steps there are from one thing they mumble to the next. */
    mumbleEvery: 100,
  },
  /** A guest's bed that has broken, and the spare one for it: see brokenBed.ts. */
  brokenBed: {
    /** If nobody is in bed at midnight, it breaks up to so many minutes later. */
    // Until 3 AM
    waits: 180,
    /** After so many minutes with no other bed, its guest takes the manager's, */
    // 75 seconds. Alone it takes about half of that to drag one to the far end.
    lasts: 120,
    /** or after so many while somebody has hold of the spare one. */
    atMost: 180,
    /** Who has another within so many minutes is pleased. */
    soon: 75,
    /** They shout of it again after so many steps. */
    // 9 seconds
    shoutEvery: 180,
    /** How wide and deep the spare one is to those who take hold of it. */
    size: 3200,
    /** How far who holds it can be from its middle, and up to where it stays put. */
    // 1.6 and 1.1 tiles
    grip: 5120,
    slack: 3520,
    /** How far it is moved in a step at most. */
    follows: 900,
    /** How far who drags it alone walks in a step, by which two carry it as they walk. */
    // Two fifths of that
    dragSpeed: 240,
    /** It is put up from so far to the broken one. */
    // 2.5 tiles, past the nightstands
    fits: 8000,
    /** Who sleeps behind a door within so many tiles of it can wake as one drags it, */
    heardFrom: 3,
    /** in each step with such a chance, in percent. */
    // One in three or so who are passed do
    wakes: 1,
  },
  /** The guest who takes things of the inn to their room: see thief.ts. */
  thief: {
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
  /** The shoe that somebody has left, who rings about it: see shoe.ts. */
  shoe: {
    /** They ring up to so often, so many minutes after nobody heard them out, */
    tries: 3,
    again: 20,
    /** and never from then on. */
    until: 16 * 60,
    /** They come by so many minutes after somebody has heard them out, */
    // A minute and a half
    comesAfter: 150,
    /** and wait for so many, or so many more if they are asked to. */
    waits: 60,
    waitsLonger: 45,
    /** What they pay for it. */
    tip: 10,
  },
  /** The box that somebody leaves on the desk, with their mother in it: see mothersBox.ts. */
  mother: {
    /** Somebody else has left it if no guest checks out for so many minutes. */
    leftWithin: 60,
    /** How far along the desk it stands, of its length: clear of the bell and the lamps. */
    along: 0.83,
    /** How wide and deep it is, as what a guest gives away: see keepsakes.ts. */
    size: { width: 1600, height: 1400 },
    /** How far it is shoved in each step in which somebody stands at the desk. */
    // Off the edge in some 10 seconds
    shove: 8,
    /** They ring so many minutes after they have left it, */
    ringsAfter: 20,
    /** up to so often, so many minutes after nobody heard them out, */
    tries: 3,
    again: 20,
    /** and never from then on. Then they come all the same. */
    until: 17 * 60,
    /** She can lie on a floor, or be out in the street, for less than so many steps. */
    // 20 seconds
    mindsAfter: 400,
    /** They come by so many minutes after the call, */
    comesAfter: 120,
    /** and wait for so many, or so many more if they are asked to. */
    waits: 60,
    waitsLonger: 45,
    /** What they pay if she was looked after, and if she wasn't. */
    tip: 15,
    tipIfCold: 5,
  },
  /** Two who wait for each other, each in the lobby of another inn: see otherLobby.ts. */
  otherLobby: {
    /** The one who isn't here rings so many minutes after the other has come in, */
    ringsAfter: 20,
    /** up to so often, so many minutes after nobody gave them an answer, or a wrong one, */
    tries: 4,
    again: 15,
    /** and never from then on. */
    until: 20 * 60,
    /** Who waits gets worried after so many minutes, */
    worriesAfter: 75,
    /** and leaves after so many, or so many more if they are told to wait. */
    waits: 150,
    waitsLonger: 45,
    /** The other is there so many minutes after they know where they are. */
    comesAfter: 30,
    /** What they pay once they have met, and if one was sent astray before. */
    tip: 15,
    tipIfLost: 8,
  },
  /** Somebody who looks for his wife at night, and doesn't know her room: see bob.ts. */
  bob: {
    /** The looks of guests who wear a suit, of which he has one. */
    looks: [1, 4, 7],
    /** How far he walks in a step, on his own and with somebody, in place of `guestSpeed`. */
    speed: 300,
    follows: 520,
    /** How near he keeps to who has him along, and from how far away he has lost them, in tiles. */
    besideTiles: 1.2,
    letsGoTiles: 7,
    /** How many steps he knocks for, and how many he rests before the next door. */
    // 2 and 6 seconds
    knockSteps: 40,
    rests: 120,
    /** From then on he knocks no more on his own, and lies down, in minutes after midnight. */
    until: 23 * 60 + 30,
    /** Then he gets up and leaves in the morning, */
    leavesAt: 6 * 60,
    /** and this is when one can read what he thinks of the inn, for so many minutes. */
    writesAt: 8 * 60,
    readFor: 180,
    /** She rings the desk so many minutes after he has come in: see outsideCall.ts. */
    ringsAfter: 12,
    calls: { tries: 3, again: 12, until: 23 * 60 + 45 },
    /** What it moves the happiness of his wife by. */
    // Not with the other stars, as each of those has a character in save codes
    stars: { back: 1, lost: -1 },
  },
  /** Who eats what was meant for breakfast, in the night before: see cheese.ts. */
  cheese: {
    /** For how many minutes they eat, */
    // 16 seconds
    eats: 26,
    /** and every so many steps they say something with their mouth full. */
    // 5 seconds
    munchEvery: 100,
    /** After so many minutes they give up on getting out of their room. */
    givesUpAfter: 60,
    /** They lose crumbs every so many tiles. */
    crumbsEvery: 4,
    /** What it moves their happiness by to be let have it, or to have to pay for it. */
    stars: { fed: 1, billed: -1 },
  },
}
