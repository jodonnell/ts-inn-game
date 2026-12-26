/* What guests come or call for. */

export const WISHES = {
  /** The coffee that guests fetch in the lobby: see coffee.ts. */
  // 1000 to a percent. After a cup they want another in 6 to 12 hours, and any
  // morning. Who found none looks again after about an hour or more.
  coffee: {
    /** How many cups there are in it once coffee is made, for guests and players. */
    holds: 4,
    /** How many poured by players can be about at once, and how wide each is. */
    mostOut: 3,
    // 8 by 8 px
    cupSize: { width: 800, height: 800 },
    /** How likely it is for each guest that they drink none, in percent. */
    none: 20,
    /** How much they want one, from 0 to this. They go for it from `fetchFrom` on. */
    full: 100_000,
    fetchFrom: 80_000,
    /** By how much it rises each minute, for each guest at a rate of their own. */
    rises: { from: 110, to: 230 },
    /** How high it is as the game starts, */
    atStart: { from: 70_000, to: 100_000 },
    /** and what is left of it once they have found the machine empty. */
    afterNone: 70_000,
    /**
     * Nobody goes for one before `firstFrom` on the first day, or `from` on others, for
     * players to have had the time to make it, nor on any day from `until` on. In
     * minutes after midnight.
     */
    // 10 AM. Players get up at 6.
    firstFrom: 10 * 60,
    // 7:30 AM
    from: 7 * 60 + 30,
    // 5 PM
    until: 17 * 60,
    /** For how many minutes one fills their cup, */
    // 3 seconds
    pours: 5,
    /** and drinks from it once they sit. */
    // 9 to 19 seconds
    lasts: { from: 15, to: 31 },
    /** How much less tired a cup makes them, as counted in `tiredness`. */
    // 4%, which is about 11 minutes of the evening
    wakes: 4_000,
    /** One in so many says something nice of it. */
    oneInPraises: 3,
  },
  /** The phone at the front desk, on which guests call: see phone.ts. */
  // Seven to nine on a day, and one guest again after 75 seconds at the earliest. It
  // rings for 28 seconds, for who is in the furthest room to walk to it, and again
  // 19 to 38 later.
  phone: {
    /** Nobody calls before this day, counted from the first, which is 0. */
    // Enough goes wrong on the first
    fromDay: 1,
    /** How many guests call on a day: any of these, as likely as another. */
    callsPerDay: { from: 7, to: 10 },
    /** Between which times they first do, spread over it, in minutes after midnight. */
    comes: { from: 8 * 60, to: 20 * 60 },
    /** From this time on it rings no more that day. */
    until: 21 * 60,
    /** For how many minutes of the clock it rings. */
    ringMinutes: 45,
    /** How often a guest tries on a day, */
    tries: 3,
    /** and how many minutes later they do again. */
    again: { from: 30, to: 60 },
    /** Nobody calls who goes out or checks out within so many minutes. */
    freeFor: 120,
    /** Nor who has called within so many minutes. */
    apart: 120,
    /** For how many minutes who calls waits for an answer before they hang up. */
    answerWithin: 60,
    /** From how many minutes after they asked for something it is late. */
    // 75 seconds
    lateAfter: 120,
    /** How far from the phone someone can go who is on it, in tiles. */
    cordTiles: 3,
    /**
     * How far its ringing is heard, in tiles, as for `earshot`, and which share of
     * it comes through each shut door on the way.
     */
    // The furthest bed is 55 tiles away, behind two doors.
    heard: { allTiles: 10, noneTiles: 120, throughDoor: 0.7 },
  },
  /** How far apart calls and those who come in are from all else that is new: see pace.ts. */
  pace: {
    /** From this day on, counted from the first, which is 0. */
    fromDay: 1,
    /** At most so many new things are to come within so many minutes. */
    // Two in 30 seconds
    ...{ most: 2, within: 48 },
    /** After so many without any, the next one comes at once, */
    // 63 seconds, as nobody can call at times
    quiet: 100,
    /** from who hasn't called within so many, */
    apart: 80,
    /** and somebody new this much later, if nobody has called by then. */
    comesAfter: 10,
    /** Between these times of the day. */
    ...{ from: 10 * 60, to: 20 * 60 },
  },
  /** The breakfast that guests order once the kitchen is open: see breakfast.ts. */
  // First guesses, not played yet
  breakfast: {
    /** Who goes to sleep from this time on orders for the next morning, */
    ordersFrom: 19 * 60,
    /** so many of them out of 100. */
    percent: 80,
    /** By when they want it, in minutes after midnight, in steps of so many. */
    // 7 to 9:30 AM, which is a minute and a half of play
    by: { from: 7 * 60, to: 9 * 60 + 31 },
    every: 15,
    /** Who has to go to work wants it before this. */
    byForWork: 8 * 60,
    /** They are up so many minutes before that, */
    wakesBefore: 45,
    /** and so many after it they give up on it. */
    // 38 seconds
    givesUpAfter: 60,
    /** After how many minutes on a tray it is cold. */
    // 28 seconds. The way to the furthest room takes 16, or 10 for who runs
    coldAfter: 45,
    /** For how many minutes a guest eats, before they put the tray out of their room. */
    // 19 seconds
    eats: 30,
    /** How many steps one person takes to wash up one tray. */
    // 2.5 seconds
    washing: { workSteps: 50 },
    /** How many trays there are, each with a plate, and how wide and deep one is. */
    // 30 by 20 px
    trays: 3,
    /** How many more can be bought, */
    moreTrays: 2,
    /** and for how many there is room under the lamp that keeps them warm. */
    onPass: 3,
    traySize: { width: 3000, height: 2000 },
  },
  /** The night porter who is a guest, and answers that phone too: see porter.ts. */
  porter: {
    /** After how many minutes of ringing he sets off for it. */
    // Two rings: 5 seconds
    setsOffAfter: 8,
    /** How far he walks in a step on the way there, in place of `guestSpeed`. */
    // Slower than players walk
    speed: 520,
    /** For how many minutes he waits at the desk for somebody to tell what he has promised. */
    // 25 seconds
    waits: 40,
    /** How near a player has to be for that, in tiles, with no wall between. */
    // From anywhere in the lobby
    tellsWithin: 18,
  },
}
