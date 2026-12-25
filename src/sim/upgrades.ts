import type { InnItemId } from "./config"
import type { GameState } from "./state"

/*
 * What the inn has bought in the shop for good, see shop.ts, as the rules ask for it. Each
 * has its price and its numbers in `innShop`, in config/money.ts, and what it changes is
 * in the rule that it changes.
 */

/** What tells what the inn has. */
export type Equipped = Pick<GameState, "innOwns">

export const hasUpgrade = ({ innOwns }: Equipped, id: InnItemId): boolean =>
  innOwns.includes(id)
