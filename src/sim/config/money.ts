/* What guests pay, what the inn costs, and the report on it. */

/** What the shop sells to each player for themselves: see shop.ts. */
export type ItemId = "goodBroom" | "betterMop" | "basket" | "runningShoes"

/**
 * And what it sells to the inn, for all of them: what each costs, and the numbers of what
 * it does. To have one more, it goes here, its name and what it does in src/ui/words/, and
 * the rule that it changes asks `hasUpgrade`. Buying, saving and checking go by this list.
 */
const INN_SHOP = {
  /** How far from the phone someone can go who is on it, in place of `cordTiles` in wishes.ts */
  longCord: { price: 20, tiles: 8 },
  /** How much work anybody does in a step then, instead of 1: at toilets, see tools.ts, */
  properPlunger: { price: 30, work: 2 },
  /** and at the fuse box. */
  fuseLabels: { price: 30, work: 2 },
  /** How many things a bin holds, in place of `binHolds` in chores.ts */
  biggerBins: { price: 40, holds: 5 },
  /** How many patches of mud who comes in from the rain leaves, in place of `mudPatches` in chores.ts */
  doormat: { price: 40, patches: 2 },
  /** How many sheets and towels there are besides those in the rooms, in place of `spares` in chores.ts */
  spareLinen: { price: 50, spares: 4 },
  /** How many cups there are in it once coffee is made, in place of `holds` in wishes.ts */
  bigCoffeeMachine: { price: 80, holds: 8 },
  /** By how much less time it takes to repair a floorboard, in percent: see disrepair.ts */
  goodHammer: { price: 30, percentLess: 50 },
  /** By how much less likely a door is to wake who sleeps, in percent: see waking.ts */
  oiledHinges: { price: 40, percentLess: 50 },
  /** How many fewer toilets block of which guests would call, in percent: see phone.ts */
  betterPipes: { price: 90, percentFewer: 50 },
  /** How much longer guests at the desk take to get cross, in percent: see patience.ts */
  lobbySofa: { price: 80, percentLonger: 50 },
  /**
   * How many stars at most, of those that something has cost them, a cookie makes up for
   * to who comes in once there are some: see stays.ts
   */
  deskCookies: { price: 40, stars: 1 },
  /** How many more stars a room is worth that was made up while they were out: see makingUp.ts */
  bathrobes: { price: 70, stars: 1 },
} satisfies Record<string, Readonly<{ price: number; [more: string]: number }>>
export type InnItemId = keyof typeof INN_SHOP

// Room 1 is the master bedroom
const ROOM_PRICES: Readonly<Record<string, number>> = {
  ...{ "room-1": 90, "room-2": 50, "room-3": 50 },
  ...{ "room-4": 50, "room-5": 50 },
}

const PAYS_PERCENT: Readonly<Record<number, number>> = {
  ...{ 1: 25, 2: 50, 3: 80, 4: 100, 5: 120 },
}

export const MONEY = {
  /**
   * What a night in each room costs, by the name of its map. The words in
   * src/ui/words.ts name them too.
   */
  roomPrices: ROOM_PRICES,
  /** How much of that they pay for each number of stars that they give, in percent. */
  // Every stay starts at 4: see `stars` in happiness.ts
  paysPercent: PAYS_PERCENT,
  /**
   * For how many steps the report can't be closed at first, so that a press that
   * was meant for something else doesn't.
   */
  // 0.7 seconds
  closeSteps: 14,
  /**
   * What there is to pay for the inn on a day at first, and by how much more that is
   * on each day from one of them on, counted from 0: see money.ts.
   */
  // From Sunday
  mortgage: { perDay: 100, climbs: 25, climbsFrom: 2 },
  /** What each thing costs that the shop sells to a player, and does. */
  shop: {
    /** How much work one does with it in a step, instead of 1: at cobwebs, see tools.ts, */
    goodBroom: { price: 20, work: 2 },
    /** and at mud. */
    betterMop: { price: 60, work: 2 },
    /** For walking and running */
    runningShoes: { price: 200, percentFaster: 15 },
    /** How many small things one can carry in it at once: see `hasRoomFor` in loose.ts */
    basket: { price: 120, holds: 3 },
  },
  /** What each thing costs that it sells to the inn, and does. */
  innShop: INN_SHOP,
  /** How many things on a shelf of the shop are seen at once: the rest is on its next pages. */
  // With letters that can be read in the smallest window
  shelf: { perPage: 3 },
  /**
   * What it costs to repair the first room that the storm has closed, and the second,
   * whichever they are: see repairs.ts. And how many things and patches of mud lie on
   * the floor of each as it is open again: any of these.
   */
  // More than any guest leaves
  repair: {
    prices: [150, 250],
    strewn: { from: 4, to: 6 },
    mud: { from: 2, to: 4 },
  },
  /** How the report on a day is revealed before that: see ceremony.ts. */
  // 5 seconds with two guests, and 11 with a full inn
  ceremony: {
    /** How many steps it has to come into view, before the first guest */
    comesSteps: 16,
    /** How many each guest gets, and all of them at most: more go by faster */
    guestSteps: 28,
    guestsSteps: 168,
    /** When their first star comes, and each after it, as a share of their steps */
    firstStar: 0.3,
    nextStar: 0.12,
    /** How long the money counts up for */
    countSteps: 26,
  },
}
