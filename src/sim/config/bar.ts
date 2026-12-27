/* The bar in the evening: see bar.ts. */

/** Those of the town who come again and again: see townRegulars.ts. */
export type RegularId = "walt" | "dolores" | "merle"
type Regular = Readonly<{
  look: number
  drink: "whiskey" | "beer" | "cocktail"
}>

export const BAR = {
  bar: {
    /** Between which times guests come down, in minutes after midnight. */
    // 5 PM until 11 PM
    ...{ opens: 17 * 60, closes: 23 * 60 },
    /** How many minutes it takes until the next one does, with a player there, and with none. */
    // 4 to 10 seconds, and 19 to 38
    comes: { tended: { from: 6, to: 17 }, untended: { from: 30, to: 61 } },
    /** For how many minutes one waits for a drink before they go up again. */
    // A minute and 50 seconds
    patience: { tended: 100, untended: 80 },
    /** After how much of that they drum on the counter, in percent. */
    drumsAfter: 50,
    /** Nobody comes, or has another, with less time than this until they are to be elsewhere. */
    leavesBefore: 40,
    /** For how many minutes before it closes nobody comes any more, as it takes them up to 50. */
    lastComes: 60,
    /** How many drinks one has in an evening, if they get them. */
    most: { from: 2, to: 5 },
    /** How many glasses there are, and how many of them one can carry. */
    ...{ glasses: 6, hands: 2 },
    /** From how far away one hands a drink over, or takes a glass from the counter. */
    // 2.3 tiles, which is from behind the counter to who sits before it
    serveReach: 7360,
    /** What each costs, for how many steps one works on it, and for how many minutes it lasts. */
    drinks: {
      // 1.2 seconds
      whiskey: { price: 8, workSteps: 24, lasts: 25 },
      // See below: it takes 2.
      beer: { price: 8, workSteps: 40, lasts: 40 },
      // 3.5 seconds
      cocktail: { price: 13, workSteps: 70, lasts: 32 },
    },
    /**
     * A beer runs for as long as one holds the tap open. With less than `least` in it there is
     * no beer. Until `workSteps` it is half a glass, from `over` on it has run over, and at
     * `stops` one lets go by themselves.
     */
    // Half a second, 2.6 seconds and 3.5
    tap: { least: 10, over: 52, stops: 70 },
    /** The tip for a full glass, in percent, by how many minutes one waited for it at most. */
    // 13 seconds and 25
    tips: [
      { within: 20, percent: 50 },
      { within: 40, percent: 25 },
    ],
    /** From which drink on one is loud, and how much more they tip then, in percent. */
    loud: { from: 2, percent: 150 },
    /** From which on they are drunk: they sing on their way up, and have a hangover. */
    drunkFrom: 3,
    /** For how many steps one works on each glass that is washed. */
    // 0.8 seconds
    washSteps: 16,
    /** People from the town, who come in from the street: see townspeople.ts. */
    town: {
      /**
       * How many come on an evening: by how far word has got round of the bar, which is one
       * further after an evening on which more people were served than waited in vain, and one
       * back after any other on which somebody did.
       */
      come: {
        byWord: [2, 4, 5, 6, 7, 8, 9],
        begins: 1,
        /** On Friday and Saturday, and while only one player is there, in percent of that. */
        ...{ weekend: 140, alone: 65 },
        /** Never more than these, as two players couldn't serve them. */
        most: 12,
      },
      /** How often two come together, in percent, and how many steps one is behind the other. */
      ...{ pairs: 35, apartSteps: 18 },
      /** The last ones come so many minutes before it closes. */
      lastComes: 100,
      /** All get up to go home so many before that, as it takes them some 20. */
      homeBefore: 40,
      /** Who still isn't gone so many after it, as a door is locked, is so without a way. */
      goneAfter: 60,
      /** How many drinks one has, if they get them. */
      most: { from: 1, to: 4 },
      /** How often who is drunk falls asleep in their seat, in percent, and snores every so many steps. */
      ...{ dozes: 15, snoresEvery: 160 },
      /**
       * How often who has had a drink, and isn't drunk, would like a room if one is left, in
       * percent, and until when, in minutes after midnight.
       */
      ...{ wantsRoom: 8, asksUntil: 21 * 60 },
      /** What they look like: see townLodgers.ts in src/render. */
      looks: { from: 18, to: 23 },
      /** Those who come again and again, with what they always have, */
      regulars: {
        walt: { look: 23, drink: "whiskey" },
        dolores: { look: 24, drink: "cocktail" },
        merle: { look: 25, drink: "beer" },
      } satisfies Record<RegularId, Regular>,
      /** and how often the next to come is one of them who hasn't been there that evening, in percent. */
      regularly: 35,
    },
  },
}
