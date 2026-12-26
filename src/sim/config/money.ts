/* What guests pay, what the inn costs, and the report on it. */

/** What the shop sells to each player for themselves: see shop.ts. */
export type ItemId =
  "goodBroom" | "betterMop" | "basket" | "runningShoes" | "keyRing"

/**
 * And what it sells to the inn, for all of them: what each costs, and the numbers of what
 * it does. To have one more, it goes here, its name and what it does in src/ui/words/, and
 * the rule that it changes asks `hasUpgrade`. Buying, saving and checking go by this list.
 */
const INN_SHOP = {
  /** How far from the phone someone can go who is on it, in place of `cordTiles` in wishes.ts */
  longCord: { price: 20, tiles: 8 },
  /** How much work anybody does in a step then, instead of 1: at toilets, see tools.ts, */
  properPlunger: { price: 10, work: 2 },
  /** and at the fuse box. */
  fuseLabels: { price: 10, work: 2 },
  /** How many things a bin holds, in place of `binHolds` in chores.ts */
  biggerBins: { price: 10, holds: 5 },
  /** How many patches of mud who comes in from the rain leaves, in place of `mudPatches` in chores.ts */
  doormat: { price: 20, patches: 2 },
  /** How many sheets and towels there are besides those in the rooms, in place of `spares` in chores.ts */
  spareLinen: { price: 30, spares: 4 },
  /** How many cups there are in it once coffee is made, in place of `holds` in wishes.ts */
  bigCoffeeMachine: { price: 30, holds: 8 },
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
  /** After how many steps with nobody by it an open door shuts itself: see doorClosers.ts */
  // 5 seconds, 3 before a guest minds
  doorClosers: { price: 60, shutsAfter: 100 },
  /** What who gives the most stars leaves in it, besides what they pay: see money.ts */
  tipJar: { price: 40, tip: 5 },
  /** For how many minutes it runs, in place of `linen.washes` in chores.ts */
  // Rooms 1 and 2 are near it, and one in two there wakes from a wash.
  fasterWasher: {
    ...{ price: 90, washes: 60 },
    /**
     * Who sleeps within so many tiles can wake from it, as likely as this in percent,
     * each time that so many minutes have gone by: see racket.ts.
     */
    loud: { withinTiles: 16, every: 10, percent: 10 },
  },
  /**
   * What a snack out of it costs, how likely each guest is to want one who comes so near on a
   * day, in percent, and after how many steps they drop the wrapper: see snacks.ts.
   */
  // 2 to 5 seconds
  vendingMachine: {
    ...{ price: 100, sells: 8, percent: 80, withinTiles: 5 },
    eats: { from: 40, to: 101 },
  },
  /**
   * How likely noise at night is to wake guests, in percent of what it was, between which
   * times that is, in minutes after midnight, and how likely one is to miss their alarm, in
   * percent: see earplugs.ts.
   */
  // From 9 PM to 9 AM
  earplugs: {
    ...{ price: 60, percent: 50, missesAlarm: 40 },
    night: { from: 21 * 60, until: 9 * 60 },
  },
  /** It hangs in the lobby, and does nothing at all. */
  portrait: { price: 500 },
  /** From how many tiles it hears what guests complain of: see parrot.ts */
  parrot: { price: 80, hearsWithin: 8 },
  /** For how many minutes it sleeps on a bed, and is up in between: see cat.ts */
  // A minute and a half to three, and one to two
  cat: {
    price: 90,
    naps: { from: 150, to: 300 },
    prowls: { from: 100, to: 200 },
  },
  /**
   * Between which times it is on each evening, in minutes after midnight, and what it takes in
   * for each hour of that: see karaoke.ts. And whom it wakes, as for the washer.
   */
  // From 8 to 11 PM. Rooms 1 and 2 are near it, and nobody there sleeps through it.
  karaoke: {
    ...{ price: 150, from: 20 * 60, until: 23 * 60, takes: 15 },
    loud: { withinTiles: 28, every: 30, percent: 100 },
  },
  /** From the next day on guests order breakfast: see kitchen.ts */
  kitchen: { price: 400 },
  /** From the next day on guests come down for a drink in the evening: see bar.ts */
  bar: { price: 480 },
  /** Lamps on the key rack, one for each room, lit while that is ready: see freeRooms.ts */
  readyLights: { price: 20 },
} satisfies Record<string, Readonly<{ price: number; [more: string]: unknown }>>
export type InnItemId = keyof typeof INN_SHOP

/** Or a better bed for one of its rooms, by the room's name: see betterBeds.ts. */
export type BedId = `bed:${string}`

// Room 1 is the master bedroom
const ROOM_PRICES: Readonly<Record<string, number>> = {
  ...{ "room-1": 90, "room-2": 50, "room-3": 50 },
  ...{ "room-4": 80, "room-5": 80 },
  // Those of the first wing are new, and dearer than any before: two players can't look after
  // more than some six rooms a day, so that more of them only pay if a night costs more.
  ...{ "room-6": 120, "room-7": 120, "room-8": 120 },
  ...{ "room-9": 170, "room-10": 170 },
  // and of the first floor above
  ...{ "room-201": 180, "room-202": 180, "room-203": 180 },
  ...{ "room-204": 255, "room-205": 255 },
}

/** The same for a secret reviewer, as others read what they write. */
const REVIEW_PAYS_PERCENT: Readonly<Record<number, number>> = {
  ...{ 1: 0, 2: 25, 3: 100, 4: 250, 5: 500 },
}

const PAYS_PERCENT: Readonly<Record<number, number>> = {
  ...{ 1: 40, 2: 60, 3: 80, 4: 100, 5: 120 },
}

export const MONEY = {
  /** What the inn is given for each press of the cheat: see `withCheats` in money.ts. */
  cheatGives: 1000,
  /**
   * What a night in each room costs, by the name of its map. The words in
   * src/ui/words.ts name them too.
   */
  roomPrices: ROOM_PRICES,
  /** How much of that they pay for each number of stars that they give, in percent. */
  // Every stay starts at 4: see `stars` in happiness.ts
  paysPercent: PAYS_PERCENT,
  reviewPaysPercent: REVIEW_PAYS_PERCENT,
  /**
   * For how many steps the report can't be closed at first, so that a press that
   * was meant for something else doesn't.
   */
  // 0.7 seconds
  closeSteps: 14,
  /**
   * What there is to pay for the inn on a day at first, and by how much more that is
   * on each day from one of them on, counted from 0: see money.ts. If there isn't enough
   * for all of it, the bank `leaves` the inn so much, as far as it has that.
   */
  // From Sunday
  // Enough for either repair, for who is in debt to get out of it. An inn that grows can keep up
  // with this climb: see docs/playtest-numbers.md.
  mortgage: { perDay: 90, climbs: 10, climbsFrom: 2, leaves: 70 },
  /** What each thing costs that the shop sells to a player, and does. */
  shop: {
    /** How much work one does with it in a step, instead of 1: at cobwebs, see tools.ts, */
    goodBroom: { price: 20, work: 2 },
    /** and at mud. */
    betterMop: { price: 20, work: 2 },
    /** For walking and running */
    runningShoes: { price: 100, percentFaster: 15 },
    /** How many small things one can carry in it at once: see `hasRoomFor` in loose.ts */
    basket: { price: 60, holds: 3 },
    /** For more than one key at a time: see keys.ts */
    keyRing: { price: 50 },
  },
  /** What each thing costs that it sells to the inn, and does. */
  innShop: INN_SHOP,
  /** How many things on a shelf of the shop are seen at once: the rest is on its next pages. */
  // With letters that can be read in the smallest window
  shelf: { perPage: 3 },
  /**
   * What a better bed costs, for one room at a time, and how much more a night in it does:
   * see betterBeds.ts.
   */
  betterBed: { price: 70, perNight: 15 },
  /**
   * What it costs to repair the first room that the storm has closed, and the second,
   * whichever they are, besides wood and metal: see cellar.ts here. A room that is boarded
   * up in a wing costs money alone: see repairs.ts. And how many things and patches of mud lie on
   * the floor of each as it is open again: any of these.
   */
  // More than any guest leaves
  repair: {
    prices: [40, 70],
    boardedUp: 100,
    strewn: { from: 4, to: 6 },
    mud: { from: 2, to: 4 },
  },
  /**
   * What a wing costs, for how many whole days it is built, and the first evening on which
   * it is sold: see wings.ts.
   */
  // Not before Monday, as the first days have enough to them
  wing: { price: 250, buildDays: 2, firstEvening: 3 },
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
