import { CONFIG, type Config } from "./config"
import type { Course, Dish, Filling } from "./state"

/*
 * What there is to make in the kitchen. All of it is in one table, `recipes` in
 * config/recipes.ts, and whatever has to do with meals asks that, so that a new one is a new
 * line there. How each is made is in cooking.ts.
 */

/** All of them, in the order in which they are told. */
export const COURSES = Object.keys(CONFIG.recipes) as readonly Course[]

/** What there is for sandwiches. */
export const FILLINGS: readonly Filling[] = CONFIG.fillings

/** What somebody can want in one: any two of them, or all. */
export const SANDWICHES: readonly (readonly Filling[])[] = [
  ...FILLINGS.map((without) => FILLINGS.filter((each) => each !== without)),
  FILLINGS,
]

/** Something for each of them. */
export const perCourse = <T>(
  each: (course: Course) => T,
): Readonly<Record<Course, T>> =>
  Object.fromEntries(COURSES.map((course) => [course, each(course)])) as Record<
    Course,
    T
  >

/** What is on the tray of who eats in the night: see cheese.ts. */
export const eatenAtNight = ({
  recipes,
}: Config): Partial<Record<Course, "good">> =>
  Object.fromEntries(
    COURSES.filter((course) => recipes[course].eatenAtNight > 0).map(
      (course) => [course, "good"],
    ),
  )

/** What orders of before there was a list of them may say. */
const BOTH: readonly Course[] = ["toast", "eggs"]

/** All that is part of an order. */
export const coursesOf = (what: Dish): readonly Course[] => {
  if (what === "both") return BOTH
  return typeof what === "string" ? [what] : what
}

/** What an order costs in all. */
export const priceOf = (what: Dish, { recipes }: Config): number =>
  coursesOf(what).reduce((sum, course) => sum + recipes[course].price, 0)
