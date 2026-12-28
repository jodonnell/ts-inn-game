import type { LootId } from "./place"

/*
 * How the street feels, in numbers, as numbers.ts of the yard has them: times are in steps,
 * of which a second has 20, and all that is far is in units, of which a tile has 3200.
 */

const TILE = 3200

/** The cells of the chest at the inn, as it is at first: see chest.ts. */
export const CHEST = { columns: 8, rows: 5 } as const
/** How many rows more each of the shelves for it has, and how many of them there can be. */
export const SHELVES = { rows: 2, most: 2 } as const
/** For so many steps the key is held that throws something away at home, for it not to be a slip. */
// 0.6 seconds
export const THROWS_AFTER = 12

export const NIGHT = {
  /** How near something is to be searched, */
  reach: 0.95 * TILE,
  /** and how long it takes to uncover what lies there, by how rare that is. */
  // From 0.7 to 2.6 seconds
  uncovers: { common: 14, uncommon: 22, rare: 34, odd: 52 },
  /** Who still walks as they open something stands still at the latest after so long. */
  settles: 8,

  /** What somebody has left out there the last time: see bags.ts. */
  bag: {
    reach: 1.5 * TILE,
    /** So near to who fell stood those who got them, */
    got: 7 * TILE,
    /** and so near to the bag they are about. */
    about: 2.25 * TILE,
  },

  /** Those who hunt through the town: see hunters.ts. */
  hunters: {
    /** Never fewer than this are about, */
    least: 2,
    /** but so many to begin with, alone and for two, */
    first: [3, 4],
    /** one more after each so many steps, and no more than this. */
    // 80 seconds
    ...{ more: 1600, most: [5, 7] },
    /** Another one comes so long after there were too few. */
    // 20 seconds
    every: 400,
    /** No nearer to anybody, and no further from one of them. */
    ...{ near: 20 * TILE, far: 34 * TILE },
    /** The same as a night begins, */
    begins: { near: 22 * TILE, far: 34 * TILE },
    /** and how near to the inn's door they never come. */
    door: 14 * TILE,
    /** Whoever is further from everybody than this makes room for another one. */
    left: 37 * TILE,
    /** They come only where nobody sees who looks so much further, and so much further round. */
    // 20 degrees
    margin: { far: 3 * TILE, half: 228 },
    /** So many places are tried for each. */
    tries: 60,
    /** Of a hundred, how many are the quick ones: one more after each so many steps, up to this. */
    quick: { first: 40, more: 160, most: 55 },
  },

  /** What those with a handgun leave where they fall: see drops.ts. */
  drops: {
    /** Of a hundred of them, so many have this on them, and the others nothing. */
    of: [
      { what: "cartridges", share: 80 },
      { what: "money", share: 5 },
      { what: "shells", share: 3 },
      { what: "nails", share: 3 },
    ],
    /** So near one takes it up by a press, and so near by walking over it. */
    reach: 1.2 * TILE,
    under: 0.7 * TILE,
  } satisfies Readonly<{
    of: readonly Readonly<{ what: LootId; share: number }>[]
    reach: number
    under: number
  }>,

  /** What a backpack does to who carries it: see carrying.ts. */
  carrying: {
    /** For each so many places that are taken up, steps are heard so much further, in percent. */
    ...{ every: 2, louder: 10 },
    /** Each piece that draws those who hunt has them guess so much less far off, up to so much. */
    ...{ draws: 25, most: 70 },
  },

  pump: {
    reach: 1.2 * TILE,
    /** It runs for so long, and half of that while somebody holds it, */
    takes: 320,
    /** and is heard so far. */
    noise: 20 * TILE,
  },

  siphon: {
    /** So many cars have fuel on a day. */
    cars: 3,
    /** How near their filler one gets it out, */
    reach: 1.2 * TILE,
    /** how long E is held for that, in all, */
    // 9 seconds
    takes: 180,
    /** each stroke of its pump, */
    stroke: 18,
    /** and from how far off it is heard. */
    noise: 5 * TILE,
  },

  /** The first trip of all: see firstTrip.ts. */
  first: {
    /** Nobody gets further than so far from the door and the car. */
    around: 3 * TILE,
    /** The enemy comes once so much has run out of the car, */
    // 3 seconds
    comesAfter: 60,
    /** no nearer to anybody, and no further from one of them. */
    ...{ near: 9 * TILE, far: 13 * TILE },
    /** How they lunge: see `clay` in combat/sim/raid/numbers.ts. */
    lunge: {
      // A second and a half, and nearly 5 tiles
      ...{ warns: 30, fixed: 8, rests: 50 },
      stalks: { speed: 260, near: 1.6 * TILE },
      run: { speed: 1000, steps: 15 },
    },
    /** Whoever falls lies there for so long, */
    lies: 40,
    /** and is let be for so long after that. */
    lets: 70,
  },

  /** Whoever is brought home: see freeing.ts. */
  freed: {
    /** How long it takes to free them. */
    helped: 40,
    reach: 1.5 * TILE,
    speed: 690,
    flees: 900,
    radius: 900,
    /** They stay so near to who they follow, */
    near: 1.7 * TILE,
    /** duck when somebody who is after anybody is so near, */
    ducks: 5 * TILE,
    /** but get up again if they would be left so far behind. */
    left: 6.5 * TILE,
    /** After a scare nothing hurts them for so long. */
    spared: 50,
    /** So near to the door they come in too. */
    home: 7 * TILE,
  },

  /**
   * So far from the door somebody has to have been before it leads home: who comes out often
   * still holds the key that leads back in.
   */
  away: 4 * TILE,
  clock: {
    /** So long one can be outdoors on a trip, in all. */
    // A minute
    most: 1200,
    /** From then on it is said loudly. */
    // Ten seconds
    warns: 200,
  },
  /** Somebody has to be in the door for so long, */
  goesIn: 8,
  /** and for longer if they leave somebody behind whom nobody else is with. */
  leaves: 60,
  /** When all are down, for so long until they wake up in bed. */
  lost: 70,
} as const
