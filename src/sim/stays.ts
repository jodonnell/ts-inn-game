import { CONFIG, type Config } from "./config"
import { DIALOGUE } from "./dialogue"
import type { Guest, Wrong } from "./state"

/**
 * What made a stay better or worse than one in a room that was simply ready. What
 * was wrong with their room says that they had to complain of it. They could choose
 * only if they also got the room that they chose.
 */
export type Reason =
  "couldChoose" | Wrong | "longWait" | "disturbed" | "ignored" | "sawBag"

/** How a guest's stay went. The reasons always come in the same order. */
export type Stay = Readonly<{ stars: number; reasons: readonly Reason[] }>

/**
 * How the stay of a guest went, or null before they have settled in, and for who
 * was here before the game. It is worked
 * out from what is known of them, and never kept, so the two can't disagree.
 */
export const stayOf = (
  guest: Guest,
  { longWaitSteps, stars }: Config = CONFIG,
): Stay | null => {
  const { plan, wasHere, room, asked, wrong, waited } = guest
  const { disturbed, ignored, sawBag } = guest
  if (plan !== "stay" || wasHere) return null
  const changes: [Reason, number][] = []
  // Every guest who may choose says this line, so it needn't be kept for each.
  const hasChosen = asked && room === DIALOGUE.choosesMaster.chooses
  if (hasChosen) changes.push(["couldChoose", stars.couldChoose])
  if (wrong !== null) changes.push([wrong, stars.complained])
  if (waited === longWaitSteps) changes.push(["longWait", stars.longWait])
  if (disturbed) changes.push(["disturbed", stars.disturbed])
  if (ignored) changes.push(["ignored", stars.ignored])
  if (sawBag) changes.push(["sawBag", stars.sawBag])
  const sum = changes.reduce((all, [, change]) => all + change, stars.ready)
  return {
    stars: Math.min(Math.max(sum, stars.least), stars.most),
    reasons: changes.map(([reason]) => reason),
  }
}
