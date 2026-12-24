/* What guests pay, what the inn costs, and the report on it. */

/** What the shop sells: see shop.ts. */
export type ItemId = "runningShoes"

const ROOM_PRICES: Readonly<Record<string, number>> = {
  ...{ "room-1": 90, "room-2": 50, "room-3": 50 },
  ...{ "room-4": 50, "room-5": 50 },
}

export const MONEY = {
  /**
   * What a guest pays for a night in each room, by the name of its map. The words in
   * src/ui/words.ts name them too.
   */
  roomPrices: ROOM_PRICES,
  /**
   * For how many steps the report can't be closed at first, so that a press that
   * was meant for something else doesn't.
   */
  // 0.7 seconds
  closeSteps: 14,
  /** What there is to pay for the inn, each day: see money.ts. */
  // Room 1 is the master bedroom
  mortgage: { perDay: 100 },
  /** What each thing in the shop costs, and does. */
  shop: {
    /** For walking and running */
    runningShoes: { price: 200, percentFaster: 15 },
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
