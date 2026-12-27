/* The mouse and the dog, and what guests do about a mouse. */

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
}
