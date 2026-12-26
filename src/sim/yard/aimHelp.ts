import type { Point } from "../world"
import type { Arena } from "./arena"
import { TURN, turned, wayOf, wayTo } from "./geometry"
import { YARD } from "./numbers"
import { isClear } from "./paths"
import type { Yard } from "./state"

/** How far off an aim may be to be helped, */
const WIDEST = TURN / 32
/** and how much of that is made up for, in percent. */
const HELP = 65

/**
 * Where a stick aims, pulled a little to whoever is nearly in the way of the shot. A thumb is
 * less exact than a mouse, which isn't helped.
 */
export const helpedAim = (
  arena: Arena,
  { foes }: Pick<Yard, "foes">,
  from: Point,
  aim: number,
): number => {
  let best: number | null = null
  for (const id in foes) {
    const foe = foes[id]
    const off = turned(aim, wayTo(from, foe))
    if (Math.abs(off) > WIDEST || (best && Math.abs(off) >= Math.abs(best)))
      continue
    if (Math.hypot(foe.x - from.x, foe.y - from.y) > YARD.pistol.range) continue
    if (isClear(arena, from, foe, 0)) best = off
  }
  return best === null ? aim : wayOf(aim + Math.round((best * HELP) / 100))
}
