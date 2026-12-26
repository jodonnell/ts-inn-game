import type { CourseId } from "./recipes"

/*
 * What can be bought for the kitchen once the inn has it, on a tree in the evening's shop:
 * see menu.ts. What each meal is made like is in recipes.ts.
 */

/** Something on that tree. */
export type MenuItem = Readonly<{
  price: number
  /** What has to be bought before it, if anything but the kitchen. */
  after: string | null
  /** How many more of 100 guests order breakfast with it, */
  percent: number
  /** and for how many minutes longer that goes on. */
  later: number
  /** How many more of 100 who are in their room in the afternoon order supper. */
  supper: number
}>

const ALL = {
  juice: { price: 80, after: null, percent: 5, later: 0, supper: 0 },
  pancakes: { price: 140, after: "juice", percent: 5, later: 30, supper: 0 },
  fullBreakfast: {
    price: 190,
    after: "pancakes",
    percent: 5,
    later: 30,
    supper: 0,
  },
  // Two more, and a lamp to keep them warm under
  trays: { price: 90, after: null, percent: 0, later: 0, supper: 0 },
  warmer: { price: 120, after: "trays", percent: 0, later: 0, supper: 0 },
  soup: { price: 120, after: null, percent: 0, later: 0, supper: 45 },
  sandwiches: {
    ...{ price: 170, after: "soup", percent: 0, later: 0, supper: 25 },
  },
} satisfies Readonly<Record<string, MenuItem>>

/** What can be on one tray, for who orders. */
type Order = Readonly<{
  what: readonly CourseId[]
  /** How much likelier than others it is. It is missing for what is as likely as any. */
  times?: number
}>

export const MENU_ITEMS = {
  menu: ALL as Readonly<
    Record<
      keyof typeof ALL,
      MenuItem & Readonly<{ after: keyof typeof ALL | null }>
    >
  >,
  /** Guests choose one of these for a meal, if all of it is for that and on the menu, */
  dishes: [
    // For breakfast
    { what: ["toast"] },
    { what: ["eggs"] },
    { what: ["toast", "eggs"] },
    { what: ["pancakes"], times: 2 },
    { what: ["toast", "eggs", "bacon"], times: 2 },
    // For supper
    { what: ["soup"] },
    { what: ["sandwich"] },
    { what: ["soup", "sandwich"] },
  ] as readonly Order[],
  /** and so many of 100 want this beside it. */
  beside: { juice: 50 } as Readonly<Partial<Record<CourseId, number>>>,
  supper: {
    /** Each guest thinks about supper at a minute of their own between these, after midnight. */
    orders: { from: 16 * 60, to: 18 * 60 + 15 },
    /** They want it so many minutes after that, */
    until: { from: 75, to: 151 },
    /** and by then at the latest. */
    last: 20 * 60 + 30,
  },
  /** How much likelier than others something is that somebody loves. */
  lovesTimes: 4,
}
