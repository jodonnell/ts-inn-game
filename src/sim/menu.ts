import { CONFIG, type Config } from "./config"
import { COURSES } from "./recipes"
import type { Course, Kitchen, MenuId } from "./state"

/*
 * What the kitchen can make, more and more of it: it is bought one thing after another on a
 * tree in the evening's shop, and guests order it from the next day on. What it is made on
 * stands there once it is bought. Kitchens of before there was a menu have none in the
 * state, and only what is made from the first.
 */

/** All that can be bought for it, each after what it comes after. */
export const MENU = Object.keys(CONFIG.menu) as readonly MenuId[]

type Has = Readonly<{ menu?: Kitchen["menu"] }>

/** Whether the kitchen has it, so that it can be made there, or used. */
export const hasOnMenu = ({ menu }: Has, id: MenuId | null): boolean =>
  id === null || menu?.[id] !== undefined

/** A menu with all these on it from a day on, and with what each of them comes after. */
export const menuWith = (
  all: readonly MenuId[],
  day: number,
): NonNullable<Kitchen["menu"]> =>
  Object.fromEntries(
    all.flatMap((id) => {
      const chain: MenuId[] = []
      for (let at: MenuId | null = id; at !== null; at = CONFIG.menu[at].after)
        chain.push(at)
      return chain.map((each) => [each, day])
    }),
  )

/** Whether guests can have it on a day. */
export const isOnMenu = ({ menu }: Has, id: MenuId, day: number): boolean =>
  (menu?.[id] ?? Infinity) <= day

/** All that guests can have on a day, for one of its meals. */
export const coursesOn = (
  kitchen: Has,
  day: number,
  { recipes }: Config,
  meal: Config["recipes"][Course]["meal"] = "breakfast",
): readonly Course[] =>
  COURSES.filter((course) => {
    const { onMenu, meal: when } = recipes[course]
    return when === meal && (onMenu === null || isOnMenu(kitchen, onMenu, day))
  })

/** How much all that is on it by a day adds to something. */
export const addedOn = (
  kitchen: Has,
  what: "percent" | "later" | "supper",
  day: number,
  { menu }: Config,
): number =>
  MENU.filter((id) => isOnMenu(kitchen, id, day)).reduce(
    (sum, id) => sum + menu[id][what],
    0,
  )
