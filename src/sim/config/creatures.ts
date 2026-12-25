/* The mouse, the goose, the skunk and a toddler on the run, and what guests do about a mouse. */

export const CREATURES = {
  /** What a guest does about a mouse in their room: see panic.ts. */
  panic: {
    /** How near to their door along the hallway a player sets it off, in tiles. */
    passTiles: 1,
    /** How far they run in a step. */
    // 160 px a second, twice as fast as guests walk
    speed: 800,
    /** How many steps they run one way, and how far from their door, in tiles. */
    // 1.5 seconds
    legSteps: 30,
    reachTiles: 7,
    /** How many steps they catch their breath for between two screams. */
    // Half a second
    breathSteps: 10,
    /** For how many minutes of the clock they run about, before they only tremble. */
    // 38 seconds
    lasts: 60,
    /** How near the mouse may be to their door for them to go in, in tiles, */
    shyTiles: 3,
    /** and for how many steps they wait for it to go before they dash past it. */
    // 7 seconds
    dashSteps: 140,
    /**
     * From how many minutes of the clock with the mouse in their room it costs the
     * guest some happiness, and from how many as much again.
     */
    // 28 seconds
    costsAfter: 45,
    // 94 seconds
    costsMoreAfter: 150,
    /** Within how many minutes it is to be out for them to be pleased. */
    // 19 seconds
    atOnceMinutes: 30,
    /** For how many minutes after that nobody who comes in upsets them. */
    // 19 seconds
    thankfulMinutes: 30,
  },
  /** How a mouse gets about: see scurrying.ts. Distances are in tiles. */
  // 140 px a second and 220, which is faster than anybody runs, but only for a moment
  mouse: {
    /** How far it runs in a step, about on its own, and from a player */
    speed: 700,
    fleeSpeed: 1100,
    /** How near a player frightens it, if there is no wall between */
    frightTiles: 3,
    /** How near a guest has to be to see it */
    seenTiles: 5,
    /** How near one is that it would rather not run past, but does if it has to */
    dodgeTiles: 1.5,
    /** How far it runs in one go, about on its own, and from a player at most */
    runs: { from: 2, to: 6 },
    fleesTiles: 6,
    /**
     * How much better it likes a place that is a door nearer to the street, counted as
     * if it were so much further from the players: from a guest's room, which it would
     * rather stay in, and from anywhere else.
     */
    outTiles: { fromRoom: -1, fromElsewhere: 5 },
    /** How many steps it sits between two runs, and to catch its breath from a player */
    // 0.5 to 2 seconds
    sits: { from: 10, to: 40 },
    // About half a second
    breath: { from: 6, to: 14 },
  },
  /** How a raccoon gets about, and what it does with rubbish: see raccoon.ts. */
  raccoon: {
    /** In place of the same numbers of a mouse. It is slower, and bolder. */
    // 84 px a second, and 170: less than who runs, and more than who walks
    moves: {
      ...{ speed: 420, fleeSpeed: 850, frightTiles: 2.5, fleesTiles: 8 },
      /** It would rather be out of anywhere than in it. */
      outTiles: { fromRoom: 4, fromElsewhere: 6 },
      // 0.5 to 1.5 seconds, and about half a second
      ...{ sits: { from: 10, to: 30 }, breath: { from: 8, to: 14 } },
    },
    /** How much rubbish it has with it at most, and as it comes in from the street. */
    holds: 3,
    brings: 2,
    /** How many steps it takes to get something out of a bin, and to open a door. */
    // 1.5 seconds, and 2
    digSteps: 30,
    openSteps: 40,
    /** It drops something every so many steps while it runs about. */
    dropEvery: 25,
    /** How far it goes at once with rubbish to drop, in tiles. */
    roams: { from: 5, to: 16 },
    /** From when on it leaves by itself, in minutes after midnight. */
    // 7 PM
    leavesAt: 19 * 60,
  },
  /** The mouse of the magician, who is tame: see trevor.ts and scurrying.ts. */
  trevor: {
    /** He gets out at a time that is divided by so many minutes, */
    // Up to 19 seconds after Percy is in his room
    every: 30,
    /** between these, in minutes after midnight. */
    // For players to have the time to lead him back
    hours: { from: 9 * 60, to: 20 * 60 },
    /** From how many tiles he comes to somebody who doesn't run, and how near. */
    followsTiles: 8,
    besideTiles: 1.25,
    /** How many steps Percy catches his breath for between two cries. */
    // 2 seconds
    breathSteps: 40,
  },
  /** A bat that flies to the light: see bat.ts. Distances are in tiles. */
  bat: {
    /** How it gets about, in place of what the mouse does by these names. */
    // 160 px a second and 260. It hardly ever hangs still.
    wings: {
      ...{ speed: 800, fleeSpeed: 1300 },
      ...{ sits: { from: 1, to: 8 }, breath: { from: 10, to: 20 } },
    },
    /** How near a lamp it flies about it, and a player can reach to put it out */
    lampTiles: 2,
    /** How far it flits about in one go */
    flits: 4,
    /** How near a guest has to be to see it */
    seenTiles: 6,
    /** How near who runs or shouts frightens it, and how far back it flies */
    scaredTiles: 6,
    backTiles: 14,
    /**
     * After how many minutes it finds its own way out, and for how many more it waits for
     * nobody to see that.
     */
    // Nearly three minutes, and half a one
    lasts: 270,
    waits: 45,
    /** What its guest does about it, in place of what `panic` has for a mouse. */
    fear: {
      // A minute, as it has to be led out with the lamps
      lasts: 100,
      // 50 seconds, 80, and over two minutes
      atOnceMinutes: 80,
      costsAfter: 130,
      costsMoreAfter: 210,
    },
  },
  /**
   * How the goose gets about, and what its bite does: see goose.ts and bitten.ts. It
   * goes so far in a step in each mood, and distances are in tiles.
   */
  goose: {
    // 220 px a second
    stormSpeed: 1100,
    /** A little more than who walks, and less than who runs */
    // 138 px a second
    speed: 690,
    // 360 px a second
    chargeSpeed: 1800,
    backSpeed: 500,
    strutSpeed: 500,
    leaveSpeed: 1400,
    /** How many steps it honks as it has come in, and once it has bitten somebody */
    // 0.7 seconds
    honkSteps: 14,
    // 3 seconds
    boastSteps: 60,
    /** After how many steps it looks again for who is nearest */
    looksSteps: 10,
    /** How much nearer players seem to it, and whom it is after already */
    likesPlayers: 10,
    sticksTo: 2,
    /** How much further whom it has bitten last does */
    spares: 6,
    /** How much nearer a guest in the lobby seems before its first bite */
    startsWith: 40,
    /** How near it gets before it hisses, for how long, and then how far it charges */
    hissTiles: 3,
    // Nearly a second
    hissSteps: 18,
    chargeTiles: 10,
    /** For how many steps it hisses on once it has made up its mind where to charge */
    locksSteps: 6,
    /** How near its way has to be to a player, and to the guest whom it is after */
    biteTiles: 0.7,
    guestTiles: 1.5,
    /** For how many steps it stands there after a miss */
    skidSteps: 36,
    /** How far it backs off after a bite */
    backsOff: 5,
    /** For how many steps it bangs at a door until that is open */
    // 4 seconds
    bangSteps: 80,
    /** How far from the front door it doesn't come back */
    goneTiles: 6,
    /** At which minute of the day it has had enough */
    leavesAt: 19 * 60 + 15,
    /** For how many steps a player can do nothing, and is pushed on */
    // A bit more than a second
    yelpSteps: 24,
    pushSteps: 8,
    /** For how many steps a guest hops, and runs, and is back at the desk after how many */
    // 0.8 seconds
    hopSteps: 16,
    // 10 seconds
    runsSteps: 200,
    // 5 seconds
    hidesSteps: 100,
  },
  /** The bees that come in on some later days: see bees.ts. */
  bees: {
    /** How far they drift in a step: slower than anybody walks */
    // 70 px a second
    speed: 350,
    /** And after something sweet: a little slower than who walks ahead with it */
    // 104 px a second
    sweetSpeed: 520,
    /** From how far off they smell that, in tiles along their way, and how often in steps */
    smellTiles: 14,
    smellsEvery: 10,
    /** How many times of a hundred they drift to a guest room, if one is open. */
    likesRooms: 75,
    /** For how many steps they stay where they have got to */
    // 2 to 6 seconds
    rests: { from: 40, to: 120 },
    /** How near they sting a guest, in tiles from the middle of the swarm */
    stingTiles: 1.25,
    /** How near they slow a player down, in tiles, and to what percent of their speed. */
    slowTiles: 1.25,
    slowPercent: 55,
    /** Every so many steps who is as near as that yelps. */
    // 6 seconds
    stingsEvery: 120,
    /** At which minute of the day they have had enough */
    leavesAt: 18 * 60 + 30,
  },
  /** The dog that a guest brings: see dog.ts. */
  dog: {
    /** How far he goes in a step, and beside somebody who walks */
    // 130 px a second
    speed: 650,
    besideSpeed: 450,
    /** How near he keeps to somebody, and from where on he hurries after them, in tiles */
    besideTiles: 1.2,
    hurriesTiles: 2.5,
    /** After how many steps he looks again for his way */
    looksSteps: 10,
    /** When he barks, in steps, over and over, and for how many his mouth is open */
    // Twice in a row every 2 seconds
    barks: { at: [8, 17], every: 40, lasts: 7 },
    /** For how many steps he barks at a door until he has got it open himself */
    // 12 seconds
    opensAfter: 240,
    /** For how many minutes of the clock he rests between two looks round */
    // 50 to 95 seconds
    rests: { from: 80, to: 150 },
    /** From when on he sleeps until the morning instead, and until when, in minutes of the day */
    sleeps: { from: 21 * 60, until: 7 * 60 },
    /** And how long he naps on a bed that isn't his */
    // 12 to 25 seconds
    naps: { from: 20, to: 40 },
    /** For how many steps he is to be outside for it to be a walk, */
    // 8 seconds
    walkSteps: 160,
    /** how long he rests after one, in minutes, */
    // 3 minutes 45, nearly half of a day
    contentFor: 360,
    /** and after how many he has had enough of being led about without. */
    // 56 seconds
    ledFor: 90,
    /**
     * For how many steps he barks before anybody minds, how many tiles away they do,
     * through two shut doors at most, and how many of a hundred who sleep wake from it
     */
    // 6 seconds
    mindsAfter: 120,
    heardTiles: 20,
    wakes: 60,
    /** How many patches of mud his paws leave as he has come in, and from the rain */
    paws: { dry: 3, wet: 6 },
    /** How far apart those are, in tiles */
    pawsEvery: 2,
  },
  /**
   * The skunk by the front door: see skunk.ts. It goes so far in a step, and distances
   * are in tiles.
   */
  skunk: {
    /** No faster than somebody who waits for it now and then */
    // 32 px a second
    followSpeed: 160,
    // 80 px a second
    speed: 400,
    /** After how many steps it looks again for something to eat */
    looksSteps: 10,
    /** From how far off it smells that, by the way there */
    smellsTiles: 3.5,
    /** How near it goes to it */
    staysTiles: 1.2,
    /** How near to the front door it sits */
    sitsTiles: 1.7,
    /** How near to the end of the street it has been led off */
    offTiles: 3,
    /** At which minute of the day it has had enough */
    leavesAt: 19 * 60 + 15,
    /** After how many steps somebody who watches it says what it is after, and how often */
    // 3 seconds, and half a minute
    hungrySteps: 60,
    hungryEvery: 600,
    /** How near somebody who runs frightens it, or a door that is shut on it, and who
     * is sprayed */
    frightTiles: 4,
    /** For how many steps it warns, and for how many of them it does no more than that */
    // 6 seconds, and one
    warnSteps: 120,
    graceSteps: 20,
    /** For how many steps it sprays, and after how many it can again */
    // 1.5 seconds, and half a minute
    spraySteps: 30,
    refillSteps: 600,
    /** For how many steps somebody reeks, and how many it takes to wash that off */
    // 2 minutes, which is a bit more than 3 hours of the clock, and 4 seconds
    reekSteps: 2400,
    washSteps: 80,
    /** How near to them guests smell it, and after how many steps they ask again for air */
    reekTiles: 3,
    asksEvery: 160,
    /** For how many steps the room reeks that it has sprayed in, and how many of them a
     * step counts for with a door open to the street */
    // 4 hours of the clock
    fumesSteps: 3000,
    airs: 4,
    /** After how many steps by an open front door it comes in, and how far */
    // 10 seconds
    curiousSteps: 200,
    entersTiles: 3,
    /** How near to it guests see what it is */
    seenTiles: 3,
  },
  /**
   * How a toddler on the run gets about: see toddler.ts. Distances are in tiles, and
   * they go so far in a step.
   */
  toddler: {
    // 160 px a second: faster than players walk, and slower than they run
    speed: 800,
    /** By the hand of a player, who may run, and tired, on the way to bed */
    ledSpeed: 1000,
    homeSpeed: 500,
    /** How near a player has them run off, and how near one they would rather not pass */
    frightTiles: 4,
    dodgeTiles: 1.5,
    /** How far they run in one go, for fun and from a player at most */
    runs: { from: 4, to: 10 },
    fleesTiles: 8,
    /** For how many steps they stop to giggle */
    // 0.7 to 1.5 seconds
    rests: { from: 14, to: 30 },
    /** How near one has to be to catch them */
    catchTiles: 1.5,
    /** How far behind a player they walk, and from how far on they have got loose */
    besideTiles: 0.8,
    letsGoTiles: 3,
    /** How near the door of their room they go in by themselves */
    homeTiles: 1.5,
    /** After how many minutes of the clock they have had enough, and also if held */
    // 75 seconds
    lasts: 120,
    mostHeld: 240,
    /** For so many minutes at most they wait for a guest to be up in their room */
    waits: 60,
    /** How many muddy prints they leave, and how far apart */
    prints: 8,
    printEvery: 6,
    /** After how many steps their guest shouts for them again */
    // 12 seconds
    shoutEvery: 240,
  },
}
