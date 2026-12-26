import type { PersonalityId, TraitId } from "./guests"

/*
 * All meals that guests can order, in the one table that everything about them goes by: what
 * each is made on and how, what it costs, and how it is put away if it burns. Times are in
 * minutes of the inn. What each looks like is in `onTray` in src/render/kitchen.ts, by the
 * same names, and what it is called in `dish` in src/ui/words.
 *
 * Whoever makes one begins it with empty hands at the piece that it is made on. It then goes
 * through its `steps`, one after another. After the last it is put on a tray.
 */

/** What there is for sandwiches, each in a bowl of its own, which is a piece of the kitchen. */
const FILLINGS = ["ham", "cheese", "tomato"] as const
type FillingId = (typeof FILLINGS)[number]

type RecipeStep = Readonly<{ takes: number; burnsAfter: number | null }>

/** One thing that is made. */
export type Recipe = Readonly<{
  /** The kind of the piece of the kitchen that it is made on. */
  madeOn: "toaster" | "cooker" | "juicer" | "griddle" | "pot" | FillingId
  /** What has to be bought for it: see menu.ts. What has none is made from the first. */
  onMenu: "juice" | "pancakes" | "fullBreakfast" | "soup" | "sandwiches" | null
  /** When it is had. */
  meal: "breakfast" | "supper"
  /** Who loves it, and orders it far more often than anything else. */
  lovedBy: readonly (PersonalityId | TraitId)[]
  /**
   * It is begun with a tap, or made by holding for so many steps of work, by all who do. Both
   * are done with empty hands. Or it is put together on a tray in hand, of some of these with
   * a tap each, and is ready at once.
   */
  begins:
    | "tap"
    | Readonly<{ workSteps: number }>
    | Readonly<{ fillings: readonly FillingId[] }>
  /**
   * If it goes into the pan beside something else, which that is, and for how many minutes
   * that has to be on before. It is missing for all that is made by itself.
   */
  goesWith?: Readonly<{ course: string; after: number }>
  /**
   * Each goes on by itself for so long, and is then ready for somebody. If nobody comes, it
   * burns so long after that, or never. With more than one, a tap begins the next.
   */
  steps: readonly [RecipeStep, ...RecipeStep[]]
  /** For how many trays it is enough. It is missing for what is enough for one. */
  portions?: number
  /** Whether it is had hot, and so gets cold on a tray. */
  isHot: boolean
  /** What it is carried to the trash can in once it is burnt, by the id of that, if anything. */
  vessel: "pan" | "skillet" | "pot" | null
  /** What it costs, on the bill of who gets it. */
  price: number
  /** How much of it a guest eats who is up at night for it: see cheese.ts. */
  eatenAtNight: number
}>

const ALL = {
  toast: {
    madeOn: "toaster",
    ...{ onMenu: null, meal: "breakfast", lovedBy: [] },
    begins: "tap",
    // 10 seconds. Then it pops up, and waits.
    steps: [{ takes: 16, burnsAfter: null }],
    isHot: true,
    vessel: null,
    price: 15,
    eatenAtNight: 1,
  },
  eggs: {
    madeOn: "cooker",
    ...{ onMenu: null, meal: "breakfast", lovedBy: [] },
    begins: "tap",
    // 17 seconds and 12 more
    steps: [{ takes: 28, burnsAfter: 20 }],
    isHot: true,
    vessel: "pan",
    price: 20,
    eatenAtNight: 1,
  },
  juice: {
    madeOn: "juicer",
    ...{ onMenu: "juice", meal: "breakfast", lovedBy: ["hurried"] },
    // 2 seconds, and the glass is full
    begins: { workSteps: 40 },
    steps: [{ takes: 0, burnsAfter: null }],
    isHot: false,
    vessel: null,
    price: 8,
    eatenAtNight: 0,
  },
  bacon: {
    madeOn: "cooker",
    ...{ onMenu: "fullBreakfast", meal: "breakfast", lovedBy: ["partyAnimal"] },
    begins: "tap",
    // Quicker than the eggs, so it is best not to hurry with it
    goesWith: { course: "eggs", after: 5 },
    steps: [{ takes: 14, burnsAfter: 14 }],
    isHot: true,
    vessel: "pan",
    price: 15,
    eatenAtNight: 0,
  },
  pancakes: {
    madeOn: "griddle",
    ...{ onMenu: "pancakes", meal: "breakfast", lovedBy: ["earlyBird"] },
    begins: "tap",
    // 9 seconds until they are to be turned, with 8 to do it, and then 6 more
    steps: [
      { takes: 15, burnsAfter: 14 },
      { takes: 10, burnsAfter: 16 },
    ],
    isHot: true,
    vessel: "skillet",
    price: 25,
    eatenAtNight: 0,
  },
  soup: {
    madeOn: "pot",
    ...{ onMenu: "soup", meal: "supper", lovedBy: ["nightOwl"] },
    begins: "tap",
    // Stirred twice, with 9 seconds to do it each time. Once it is done it keeps.
    steps: [
      { takes: 14, burnsAfter: 16 },
      { takes: 14, burnsAfter: 16 },
      { takes: 12, burnsAfter: null },
    ],
    portions: 4,
    isHot: true,
    vessel: "pot",
    price: 18,
    eatenAtNight: 0,
  },
  sandwich: {
    // And on the two beside it
    madeOn: "ham",
    ...{ onMenu: "sandwiches", meal: "supper", lovedBy: ["easygoing"] },
    begins: { fillings: FILLINGS },
    steps: [{ takes: 0, burnsAfter: null }],
    isHot: false,
    vessel: null,
    price: 22,
    eatenAtNight: 0,
  },
} satisfies Readonly<Record<string, Recipe>>
export type CourseId = keyof typeof ALL

export const RECIPES = {
  fillings: FILLINGS,
  recipes: ALL as Readonly<
    Record<
      CourseId,
      Recipe &
        Readonly<{ goesWith?: Readonly<{ course: CourseId; after: number }> }>
    >
  >,
}
