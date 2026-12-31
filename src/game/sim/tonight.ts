import { type Dish } from "@/src/sim/dinner"

/*
 * What there is for dinner, what each takes, and which it comes to: that which a player has picked at
 * the stove, or the usual one, or the best below it that there is enough for. When there is dinner:
 * see dinner.ts.
 */

/** What was picked for a day. */
export type Tonight = Readonly<{ day: number; dish: Dish }>
