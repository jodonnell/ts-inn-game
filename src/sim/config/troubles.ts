/*
 * What goes wrong on later days: see troubles.ts. When each event may come, and how likely it
 * is, is in its entry in laterEvents.ts.
 */

export const TROUBLES = {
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
}
