/*
 * All meals that guests can order, in the one table that everything about them goes by: what
 * each is made on and how, what it costs, and how it is put away if it burns. Times are in
 * minutes of the inn. What each looks like is in `onTray` in src/render/kitchen.ts, by the
 * same names, and what it is called in `dish` in src/ui/words.
 *
 * Whoever makes one begins it with empty hands at the piece that it is made on. It then goes
 * through its `steps`, one after another. After the last it is put on a tray.
 */

type RecipeStep = Readonly<{ takes: number; burnsAfter: number | null }>

/** One thing that is made. */
export type Recipe = Readonly<{
  /** The kind of the piece of the kitchen that it is made on. */
  madeOn: "toaster" | "cooker"
  /**
   * Each goes on by itself for so long, and is then ready for somebody. If nobody comes, it
   * burns so long after that, or never. With more than one, a tap begins the next.
   */
  steps: readonly [RecipeStep, ...RecipeStep[]]
  /** What it is carried to the trash can in once it is burnt, by the id of that, if anything. */
  vessel: "pan" | null
  /** What it costs, on the bill of who gets it. */
  price: number
  /** How much of it a guest eats who is up at night for it: see cheese.ts. */
  eatenAtNight: number
}>

const ALL = {
  toast: {
    madeOn: "toaster",
    // 10 seconds. Then it pops up, and waits.
    steps: [{ takes: 16, burnsAfter: null }],
    vessel: null,
    price: 15,
    eatenAtNight: 1,
  },
  eggs: {
    madeOn: "cooker",
    // 17 seconds and 12 more
    steps: [{ takes: 28, burnsAfter: 20 }],
    vessel: "pan",
    price: 20,
    eatenAtNight: 1,
  },
} satisfies Readonly<Record<string, Recipe>>

export const RECIPES = {
  recipes: ALL as Readonly<Record<keyof typeof ALL, Recipe>>,
}
