import type { Config } from "./config"
import type { Job } from "./jobs"
import { hasItem } from "./shop"
import type { GameState, Player } from "./state"

/*
 * What the shop sells that makes a job quicker. More work is done on it in each step then,
 * by who has it, or by anybody if it is the inn's. So how much a job takes, and how far it
 * is, is the same with and without it, and two at one job each do what they can.
 */

type For<Id> = Readonly<Partial<Record<Job["type"], Id>>>

/** What of a player's own helps with which job, */
const OWN: For<"goodBroom" | "betterMop"> = {
  ...{ web: "goodBroom", mud: "betterMop" },
}
/** and what of the inn's. */
const OF_INN: For<"properPlunger" | "fuseLabels"> = {
  ...{ toilet: "properPlunger", fuses: "fuseLabels" },
}

/** How much work a player does in a step of such a job: one, or more with something for it. */
export const workInStep = (
  type: Job["type"],
  player: Pick<Player, "owns">,
  { innOwns }: Pick<GameState, "innOwns">,
  { shop, innShop }: Config,
): number => {
  const own = OWN[type]
  if (own && hasItem(player, own)) return shop[own].work
  const ofInn = OF_INN[type]
  return ofInn && innOwns.includes(ofInn) ? innShop[ofInn].work : 1
}
