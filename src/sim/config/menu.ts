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
  /** How many more of 100 guests order breakfast or supper with it, */
  percent: number
  /** and for how many minutes longer breakfast goes on. */
  later: number
}>

const ALL = {
  juice: { price: 80, after: null, percent: 5, later: 0 },
  pancakes: { price: 140, after: "juice", percent: 5, later: 30 },
  fullBreakfast: { price: 190, after: "pancakes", percent: 5, later: 30 },
} satisfies Readonly<Record<string, MenuItem>>

/** What can be on one tray, for who orders. */
type Order = Readonly<{ what: readonly CourseId[] }>

export const MENU_ITEMS = {
  menu: ALL as Readonly<
    Record<
      keyof typeof ALL,
      MenuItem & Readonly<{ after: keyof typeof ALL | null }>
    >
  >,
  /** Guests choose one of these, if all of it is on the menu, */
  dishes: [
    { what: ["toast"] },
    { what: ["eggs"] },
    { what: ["toast", "eggs"] },
    { what: ["pancakes"] },
    { what: ["toast", "eggs", "bacon"] },
  ] as readonly Order[],
  /** and so many of 100 want this beside it. */
  beside: { juice: 50 } as Readonly<Partial<Record<CourseId, number>>>,
  /** How much likelier than others something is that somebody loves. */
  lovesTimes: 4,
}
