import type { Rect } from "../world"

/* What there is to clean, carry and repair, and Sally, who helps. */

const MUD_PATCH: Rect = { x: -1200, y: -800, width: 2400, height: 1200 }

/** What Sally can be paid for besides her wage: see extras.ts. */
export type ExtraId = "fullDays" | "coffeeBreaks" | "gum"

const EXTRAS = {
  /** What it costs more for each day, and when she comes and goes then */
  // She is due at 7 AM, and to stay until 7 PM.
  fullDays: {
    perDay: 30,
    comes: { from: 7 * 60 + 20, to: 8 * 60 },
    goes: { from: 17 * 60 + 45, to: 18 * 60 + 30 },
  },
  /** The coffee that she helps herself to in the lobby: see pickMeUp.ts. */
  coffeeBreaks: {
    perDay: 10,
    /** By how much more she gets done in a step with a cup, walking and working, */
    percentFaster: 50,
    /** and for how many minutes. */
    // Nearly two minutes of play
    lasts: 180,
    /** How many tiles she walks at most to the machine as she goes for one. */
    // From the near end of the hallway. From a room it would cost her too much.
    withinTiles: 20,
    /** How many steps she takes to drink it there, */
    // 3 seconds
    drinkSteps: 60,
    /** and at most waits for a guest at the machine, or somebody who makes some. */
    // 5 seconds, and making some takes 3
    waitSteps: 100,
    /** After how many minutes she looks again if there was none. */
    // Half a minute of play or so
    looksAgain: 60,
  },
  /** For how much of `smokes` she does each time then, in percent. */
  gum: { perDay: 10, smokesPercent: 50 },
} satisfies Record<
  ExtraId,
  Readonly<{ perDay: number; [more: string]: unknown }>
>

export const CHORES = {
  /** How many steps one person takes to clean a patch of mud. */
  // 2 seconds
  mudWorkSteps: 40,
  /** How many things a trash can holds. */
  binHolds: 3,
  /** How wide and deep a bag of rubbish is, taken out of a can. */
  // 24 by 20 px
  bagSize: { width: 2400, height: 2000 },
  /** How many bags the big can in the supply closet holds. */
  canHolds: 8,
  /** How wide and deep the big bag is that they come out of it as. */
  // A tile wide
  bigBagSize: { width: 3200, height: 2800 },
  /** The linen of beds: see linen.ts and laundry.ts. */
  linen: {
    /** How wide and deep it is as it lies on a floor. */
    // 24 by 18 px
    size: { width: 2400, height: 1800 },
    /** How many sheets and towels there are at first besides those in the rooms. */
    spares: 2,
    /** For how many minutes the washer runs, */
    // 75 seconds
    washes: 120,
    /** and the dryer. */
    dries: 60,
  },
  /** What is to be done in the room of who has gone out: see makingUp.ts. */
  // One or two on the first day, which has much else to do, and then two or three
  makingUp: {
    /**
     * How many things lie on its floor besides the towels, on the first day and on
     * those after it: any of these.
     */
    othersLeft: { firstDay: { from: 1, to: 3 }, later: { from: 2, to: 4 } },
  },
  /** The towels that guests ask for on the phone: see towels.ts. */
  towel: {
    /** How many can be out of the closet at once, lying about or in hand, without a wing. */
    // All of five rails and of the shelves with the spare ones to buy, one by one
    mostOut: 9,
    /** How wide and deep one is that lies on a floor, folded. */
    // 20 by 14 px
    size: { width: 2000, height: 1400 },
  },
  /** A toilet that they say is blocked: how many steps one person works on it. */
  // 4 seconds
  toilet: {
    workSteps: 80,
    /** And on the one that runs over, until all of its water is gone. */
    floodSteps: 120,
  },
  /**
   * How many minutes the fire in the lobby burns well once there is wood on it, how many
   * steps one person takes to put some on: see fire.ts, and how much longer guests at the
   * desk take to get cross while it does, in percent: see patience.ts.
   */
  // Four and a half hours of the clock, nearly three minutes of play, and 3 seconds. On a
  // freezing evening it burns for `fireLasts` in troubles.ts instead.
  fire: { lasts: 270, workSteps: 60, percentLonger: 25 },
  /** How many steps one person takes at the fuse box to put the power back: see power.ts. */
  // 3.5 seconds, and a shout out of the black, see blackout.ts, and then every 6
  power: {
    workSteps: 70,
    /** How many steps after it went out a guest first shouts about it, */
    firstShout: 70,
    /** and how many steps are between one shout and the next. */
    shoutEvery: 120,
  },
  /**
   * How many steps one person takes to sweep away a cobweb, and after how many minutes it
   * can hang there again: see cobwebs.ts.
   */
  // 1.5 seconds, as there are many, and a day or two
  cobweb: {
    workSteps: 30,
    comesBack: { from: 24 * 60, to: 48 * 60 },
    /** From how far one is swept, in place of `reach`: a broom is long. */
    // 56 px, or 1.75 tiles
    reach: 5600,
  },
  /** How many steps one person takes to repair a floorboard. */
  // 3 seconds, as it is good for ever after
  board: {
    workSteps: 60,
    /** The same, for a board not to be repaired by who is after something else near it. */
    // 14 px, less than half a tile
    reach: 1400,
  },
  /**
   * How far who comes in from the rain walks between one patch of mud in the
   * lobby and the next. It must be at least `guestSpeed`, as they leave no more
   * than one in a step.
   */
  // 60 px, so about 9 tiles in all
  mudEvery: 6000,
  /** How many patches of mud each of them leaves in the lobby. */
  mudPatches: 4,
  /** The one patch that few of them leave in the hallway as well: see mud.ts. */
  hallMud: {
    /** One in so many does. */
    oneIn: 8,
    /** Where, in percent of their way along it: as likely in one spot as in another. */
    along: { from: 10, to: 90 },
  },
  /** The size of a patch of mud, and where it lies from the guest's feet. */
  // 24 by 12 px
  mudPatch: MUD_PATCH,
  /** Sally, who cleans: see maid.ts. */
  // She misses the first day.
  maid: {
    /** What she is paid for a day, and the first on which she comes */
    wage: 30,
    firstDay: 1,
    /** When she comes in, and when she goes, in minutes after midnight */
    // She is due at 9 AM, and to stay until 4 PM.
    comes: { from: 9 * 60 + 30, to: 10 * 60 + 30 },
    goes: { from: 14 * 60, to: 15 * 60 },
    extras: EXTRAS,
    /** How far she walks in a step */
    // 60 px a second, half as fast as a player
    speed: 300,
    /** How many times as long as others she takes to make a bed or mop up mud */
    slowness: 3,
    /** How many steps anything else takes her that others do with a tap */
    tapSteps: 25,
    /**
     * How many minutes before she goes she begins no other room any more, nor stops to
     * smoke in the middle of one
     */
    windsDown: 90,
    /** How many minutes she smokes each time */
    smokes: { from: 30, to: 46 },
    /** How often she stops to smoke after a part of a room, out of 100 */
    stopsPercent: 10,
  },
}
