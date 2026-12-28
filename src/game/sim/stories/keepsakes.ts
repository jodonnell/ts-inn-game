import { BREAD, MENDS } from "@/src/outside/town/sim/gives"
import type { Town } from "../state"
import type { KeepsakeId } from "./state"

/* What stays at the inn of the stories, and what it is good for. */

export const hasKeepsake = (
  { stories }: Pick<Town, "stories">,
  id: KeepsakeId,
): boolean => stories?.made.includes(id) ?? false

/** What a broken blue heart costs: nothing any more, once Ambrose owes nobody anything. */
export const mendsFor = (town: Pick<Town, "stories">): number =>
  hasKeepsake(town, "ticket") ? 0 : MENDS

/** How many loaves there are of a sack of flour: one more with the sourdough. */
export const loavesFor = (town: Pick<Town, "stories">): number =>
  BREAD.loaves + (hasKeepsake(town, "starter") ? 1 : 0)
